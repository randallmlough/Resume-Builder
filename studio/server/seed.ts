import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { count } from 'drizzle-orm';
import {
  DEFAULT_CONFIG,
  ResumeConfigSchema,
  ResumeDataSchema,
  type ResumeConfig,
  type ResumeData,
} from '../shared/schema.js';
import { withTransaction, type StudioDb } from './db/index.js';
import { coverLetters, resumes } from './db/schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

function readDotEnvOverrides(repoRoot: string): Record<string, string> {
  const envPath = path.join(repoRoot, '.env');
  const overrides: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return overrides;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (val) overrides[key] = val;
    }
  } catch {
    // ignore unreadable .env
  }
  return overrides;
}

const DEFAULT_STARTER_RESUME = {
  name: 'Your Name',
  contact: {
    email: 'you@example.com',
    phone: '555-123-4567',
    linkedin: 'linkedin.com/in/yourprofile',
    github: 'github.com/yourusername',
    website: 'https://example.com',
  },
  summary:
    'Software engineer focused on building fast, reliable web applications, developer tools, and well-tested backend services.',
  experience: [
    {
      company: 'Northwind Labs',
      location: 'Remote',
      startDate: 'January 2023',
      endDate: 'Present',
      overview: 'Cloud collaboration tools for distributed engineering teams.',
      technologies: ['TypeScript', 'React', 'Node.js', 'PostgreSQL'],
      positions: [
        {
          title: 'Senior Software Engineer',
          startDate: 'January 2023',
          endDate: 'Present',
          type: 'full-time',
          responsibilities: [
            'Led the redesign of the core workspace editor, cutting p95 interaction latency by 45%.',
            'Built automated unit, integration, and end-to-end test suites to keep daily deployments reliable.',
          ],
        },
      ],
    },
    {
      company: 'Contoso Cloud',
      location: 'Remote',
      startDate: 'June 2020',
      endDate: 'December 2022',
      overview: 'Developer platform for managing cloud environments and CI/CD pipelines.',
      technologies: ['TypeScript', 'Python', 'Docker', 'PostgreSQL'],
      positions: [
        {
          title: 'Software Engineer',
          startDate: 'June 2020',
          endDate: 'December 2022',
          type: 'full-time',
          responsibilities: [
            'Designed REST APIs and background job pipelines handling millions of build events per month.',
            'Collaborated across product and design to ship self-service onboarding flows.',
          ],
        },
      ],
    },
  ],
  projects: [
    {
      name: 'Starter App',
      description: 'An open-source web application template with live previews and automated testing.',
      technologies: ['TypeScript', 'React', 'SQLite'],
      github: 'https://github.com/yourusername/starter-app',
      items: [
        'Implemented real-time document editing with local-first persistence and one-click PDF export.',
      ],
    },
  ],
  education: [
    {
      institution: 'State University',
      degree: 'Bachelor of Science in Computer Science',
      startDate: '2016',
      endDate: '2020',
      location: '',
      gpa: '',
    },
  ],
  skills: [
    { name: 'TypeScript', level: 'Advanced', category: 'Programming Languages' },
    { name: 'Python', level: 'Advanced', category: 'Programming Languages' },
    { name: 'SQL', level: 'Advanced', category: 'Programming Languages' },
    { name: 'React', level: 'Advanced', category: 'Frameworks and Libraries' },
    { name: 'Node.js', level: 'Advanced', category: 'Frameworks and Libraries' },
    { name: 'PostgreSQL', level: 'Advanced', category: 'Databases' },
    { name: 'Docker', level: 'Intermediate', category: 'CI/CD, Infra, Monitoring' },
  ],
};

export function loadRepoResumeAndConfig(repoRoot = REPO_ROOT): {
  data: ResumeData;
  config: ResumeConfig;
} {
  const resumePath = path.join(repoRoot, 'resume.json');
  const configPath = path.join(repoRoot, 'config.yml');

  let rawResume: unknown = DEFAULT_STARTER_RESUME;

  if (fs.existsSync(resumePath)) {
    rawResume = JSON.parse(fs.readFileSync(resumePath, 'utf8'));
  }

  const parsedResume = ResumeDataSchema.parse(rawResume);

  // Apply PHONE_NUMBER / EMAIL overrides if present in env or .env
  const dotEnv = readDotEnvOverrides(repoRoot);
  const phone = process.env.PHONE_NUMBER || dotEnv.PHONE_NUMBER;
  const email = process.env.EMAIL || dotEnv.EMAIL;
  if (phone && (!parsedResume.contact.phone || parsedResume.contact.phone === 'REDACTED')) {
    parsedResume.contact.phone = phone;
  }
  if (email && (!parsedResume.contact.email || parsedResume.contact.email === 'REDACTED')) {
    parsedResume.contact.email = email;
  }

  let parsedConfig = DEFAULT_CONFIG;
  if (fs.existsSync(configPath)) {
    const rawCfg = YAML.parse(fs.readFileSync(configPath, 'utf8')) ?? {};
    // YAML unquoted numeric-looking hex strings may parse cleanly or need String()
    if (rawCfg.accent_color !== undefined) rawCfg.accent_color = String(rawCfg.accent_color);
    if (rawCfg.muted_color !== undefined) rawCfg.muted_color = String(rawCfg.muted_color);
    parsedConfig = ResumeConfigSchema.parse(rawCfg);
  }

  return { data: parsedResume, config: parsedConfig };
}

const SAMPLE_COVER_LETTER = `Dear Hiring Team,

I am excited to apply for the Senior Software Engineer role. Over the past several years, I have built web applications and backend services end to end across **TypeScript**, **React**, **Node.js**, and **PostgreSQL**, focusing on clean architecture and reliable delivery.

### Highlights

- **Product Engineering**: Owned complex user-facing workflows from initial specification through launch, measurably improving performance and usability.
- **Testing & Reliability**: Established automated unit, integration, and end-to-end testing loops so teams can ship quickly with confidence.
- **Cross-Functional Collaboration**: Partnered closely with product, design, and engineering peers to turn ambiguous goals into maintainable systems.

I would love to discuss how my experience can contribute to your team.

Best regards,

Your Name`;

export async function seedIfEmpty(db: StudioDb, repoRoot = REPO_ROOT) {
  await withTransaction(db, async () => {
    const [{ value }] = await db.select({ value: count() }).from(resumes);
    if (value > 0) return;

    const { data, config } = loadRepoResumeAndConfig(repoRoot);
    const now = new Date().toISOString();
    const resumeId = crypto.randomUUID();

    await db.insert(resumes).values({
      id: resumeId,
      title: 'Master Resume',
      dataJson: JSON.stringify(data),
      configJson: JSON.stringify(config),
      isMaster: 1,
      parentResumeId: null,
      baseSyncedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(coverLetters).values({
      id: crypto.randomUUID(),
      resumeId,
      title: 'General Cover Letter',
      company: 'Sample Company',
      bodyMarkdown: SAMPLE_COVER_LETTER,
      createdAt: now,
      updatedAt: now,
    });
  });
}
