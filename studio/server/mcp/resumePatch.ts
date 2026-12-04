import { z } from 'zod';
import type { ResumeConfig, ResumeData } from '../../shared/schema.js';

export const ResumePatchOpSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('set_summary'),
    summary: z.string(),
  }),
  z.object({
    op: z.literal('update_contact'),
    email: z.string().optional(),
    phone: z.string().optional(),
    linkedin: z.string().optional(),
    github: z.string().optional(),
    website: z.string().optional(),
  }),
  z.object({
    op: z.literal('toggle_visibility'),
    section: z.enum(['experience', 'projects', 'education']),
    name: z.string().min(1),
    hide: z.boolean(),
  }),
  z.object({
    op: z.literal('update_bullet'),
    section: z.enum(['experience', 'projects']),
    name: z.string().min(1),
    roleTitle: z.string().optional(),
    bulletIndex: z.number().int().min(0),
    text: z.string().min(1),
  }),
  z.object({
    op: z.literal('add_bullet'),
    section: z.enum(['experience', 'projects']),
    name: z.string().min(1),
    roleTitle: z.string().optional(),
    text: z.string().min(1),
    index: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal('remove_bullet'),
    section: z.enum(['experience', 'projects']),
    name: z.string().min(1),
    roleTitle: z.string().optional(),
    bulletIndex: z.number().int().min(0),
  }),
  z.object({
    op: z.literal('reorder_section'),
    section: z.enum(['experience', 'projects']),
    namesInOrder: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    op: z.literal('add_skills'),
    category: z.string().min(1),
    names: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    op: z.literal('remove_skills'),
    names: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    op: z.literal('update_config'),
    accent_color: z.string().optional(),
    muted_color: z.string().optional(),
    hide_summary: z.boolean().optional(),
    hide_experience: z.boolean().optional(),
    hide_projects: z.boolean().optional(),
    hide_skills: z.boolean().optional(),
    hide_education: z.boolean().optional(),
    hide_page_marker: z.boolean().optional(),
    hide_experience_overview: z.boolean().optional(),
    hide_experience_location: z.boolean().optional(),
    hide_experience_date: z.boolean().optional(),
    hide_experience_technologies: z.boolean().optional(),
  }),
]);

export type ResumePatchOp = z.infer<typeof ResumePatchOpSchema>;

function matchesName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function applyResumePatches(
  data: ResumeData,
  config: ResumeConfig,
  operations: ResumePatchOp[]
): { data: ResumeData; config: ResumeConfig; applied: string[] } {
  const nextData: ResumeData = structuredClone(data);
  const nextConfig: ResumeConfig = structuredClone(config);
  const applied: string[] = [];

  for (const op of operations) {
    switch (op.op) {
      case 'set_summary': {
        nextData.summary = op.summary;
        applied.push('Updated summary');
        break;
      }

      case 'update_contact': {
        if (op.email !== undefined) nextData.contact.email = op.email;
        if (op.phone !== undefined) nextData.contact.phone = op.phone;
        if (op.linkedin !== undefined) nextData.contact.linkedin = op.linkedin;
        if (op.github !== undefined) nextData.contact.github = op.github;
        if (op.website !== undefined) nextData.contact.website = op.website;
        applied.push('Updated contact details');
        break;
      }

      case 'toggle_visibility': {
        if (op.section === 'experience') {
          const job = nextData.experience.find((j) => matchesName(j.company, op.name));
          if (!job) throw new Error(`Experience company not found: "${op.name}"`);
          job.hide = op.hide;
          applied.push(`${op.hide ? 'Hid' : 'Showed'} experience "${job.company}"`);
        } else if (op.section === 'projects') {
          const proj = nextData.projects.find((p) => matchesName(p.name, op.name));
          if (!proj) throw new Error(`Project not found: "${op.name}"`);
          proj.hide = op.hide;
          applied.push(`${op.hide ? 'Hid' : 'Showed'} project "${proj.name}"`);
        } else {
          const edu = nextData.education.find((e) => matchesName(e.institution, op.name));
          if (!edu) throw new Error(`Education institution not found: "${op.name}"`);
          edu.hide = op.hide;
          applied.push(`${op.hide ? 'Hid' : 'Showed'} education "${edu.institution}"`);
        }
        break;
      }

      case 'update_bullet': {
        if (op.section === 'experience') {
          const job = nextData.experience.find((j) => matchesName(j.company, op.name));
          if (!job) throw new Error(`Experience company not found: "${op.name}"`);
          const pos = op.roleTitle
            ? job.positions.find((p) => matchesName(p.title, op.roleTitle!))
            : job.positions[0];
          if (!pos) throw new Error(`Position "${op.roleTitle ?? '(first)'}" not found at "${job.company}"`);
          if (op.bulletIndex >= pos.responsibilities.length) {
            throw new Error(
              `Bullet index ${op.bulletIndex} out of range (0..${pos.responsibilities.length - 1}) for "${job.company} / ${pos.title}"`
            );
          }
          pos.responsibilities[op.bulletIndex] = op.text;
          applied.push(`Updated bullet #${op.bulletIndex} at "${job.company} — ${pos.title}"`);
        } else {
          const proj = nextData.projects.find((p) => matchesName(p.name, op.name));
          if (!proj) throw new Error(`Project not found: "${op.name}"`);
          const items = proj.items ?? [];
          if (op.bulletIndex >= items.length) {
            throw new Error(
              `Bullet index ${op.bulletIndex} out of range (0..${items.length - 1}) for project "${proj.name}"`
            );
          }
          items[op.bulletIndex] = op.text;
          proj.items = items;
          applied.push(`Updated bullet #${op.bulletIndex} on project "${proj.name}"`);
        }
        break;
      }

      case 'add_bullet': {
        if (op.section === 'experience') {
          const job = nextData.experience.find((j) => matchesName(j.company, op.name));
          if (!job) throw new Error(`Experience company not found: "${op.name}"`);
          const pos = op.roleTitle
            ? job.positions.find((p) => matchesName(p.title, op.roleTitle!))
            : job.positions[0];
          if (!pos) throw new Error(`Position "${op.roleTitle ?? '(first)'}" not found at "${job.company}"`);
          const idx = op.index !== undefined ? Math.min(op.index, pos.responsibilities.length) : pos.responsibilities.length;
          pos.responsibilities.splice(idx, 0, op.text);
          applied.push(`Added bullet at index ${idx} for "${job.company} — ${pos.title}"`);
        } else {
          const proj = nextData.projects.find((p) => matchesName(p.name, op.name));
          if (!proj) throw new Error(`Project not found: "${op.name}"`);
          const items = proj.items ?? [];
          const idx = op.index !== undefined ? Math.min(op.index, items.length) : items.length;
          items.splice(idx, 0, op.text);
          proj.items = items;
          applied.push(`Added bullet at index ${idx} for project "${proj.name}"`);
        }
        break;
      }

      case 'remove_bullet': {
        if (op.section === 'experience') {
          const job = nextData.experience.find((j) => matchesName(j.company, op.name));
          if (!job) throw new Error(`Experience company not found: "${op.name}"`);
          const pos = op.roleTitle
            ? job.positions.find((p) => matchesName(p.title, op.roleTitle!))
            : job.positions[0];
          if (!pos) throw new Error(`Position "${op.roleTitle ?? '(first)'}" not found at "${job.company}"`);
          if (op.bulletIndex >= pos.responsibilities.length) {
            throw new Error(`Bullet index ${op.bulletIndex} out of range`);
          }
          pos.responsibilities.splice(op.bulletIndex, 1);
          applied.push(`Removed bullet #${op.bulletIndex} from "${job.company} — ${pos.title}"`);
        } else {
          const proj = nextData.projects.find((p) => matchesName(p.name, op.name));
          if (!proj) throw new Error(`Project not found: "${op.name}"`);
          const items = proj.items ?? [];
          if (op.bulletIndex >= items.length) {
            throw new Error(`Bullet index ${op.bulletIndex} out of range`);
          }
          items.splice(op.bulletIndex, 1);
          proj.items = items;
          applied.push(`Removed bullet #${op.bulletIndex} from project "${proj.name}"`);
        }
        break;
      }

      case 'reorder_section': {
        if (op.section === 'experience') {
          const ordered: typeof nextData.experience = [];
          const remaining = [...nextData.experience];
          for (const targetName of op.namesInOrder) {
            const idx = remaining.findIndex((j) => matchesName(j.company, targetName));
            if (idx !== -1) ordered.push(...remaining.splice(idx, 1));
          }
          nextData.experience = [...ordered, ...remaining];
          applied.push(`Reordered experience (${op.namesInOrder.join(', ')})`);
        } else {
          const ordered: typeof nextData.projects = [];
          const remaining = [...nextData.projects];
          for (const targetName of op.namesInOrder) {
            const idx = remaining.findIndex((p) => matchesName(p.name, targetName));
            if (idx !== -1) ordered.push(...remaining.splice(idx, 1));
          }
          nextData.projects = [...ordered, ...remaining];
          applied.push(`Reordered projects (${op.namesInOrder.join(', ')})`);
        }
        break;
      }

      case 'add_skills': {
        const existingLower = new Set(
          nextData.skills.map((s) => `${(s.category || 'Other').toLowerCase()}::${s.name.toLowerCase()}`)
        );
        let added = 0;
        for (const name of op.names) {
          const key = `${op.category.toLowerCase()}::${name.trim().toLowerCase()}`;
          if (!existingLower.has(key)) {
            nextData.skills.push({
              name: name.trim(),
              category: op.category,
              level: 'Advanced',
              years: '',
              keywords: [],
            });
            existingLower.add(key);
            added++;
          }
        }
        applied.push(`Added ${added} skill(s) to "${op.category}"`);
        break;
      }

      case 'remove_skills': {
        const toRemove = new Set(op.names.map((n) => n.trim().toLowerCase()));
        const before = nextData.skills.length;
        nextData.skills = nextData.skills.filter((s) => !toRemove.has(s.name.trim().toLowerCase()));
        applied.push(`Removed ${before - nextData.skills.length} skill(s)`);
        break;
      }

      case 'update_config': {
        if (op.accent_color !== undefined) {
          nextConfig.accent_color = op.accent_color.replace(/^#/, '');
        }
        if (op.muted_color !== undefined) {
          nextConfig.muted_color = op.muted_color.replace(/^#/, '');
        }
        if (op.hide_summary !== undefined) nextConfig.summary.hide = op.hide_summary;
        if (op.hide_experience !== undefined) nextConfig.experience.hide = op.hide_experience;
        if (op.hide_projects !== undefined) nextConfig.projects.hide = op.hide_projects;
        if (op.hide_skills !== undefined) nextConfig.skills.hide = op.hide_skills;
        if (op.hide_education !== undefined) nextConfig.education.hide = op.hide_education;
        if (op.hide_page_marker !== undefined) nextConfig.page_marker.hide = op.hide_page_marker;
        if (op.hide_experience_overview !== undefined) {
          nextConfig.experience.hide_overview = op.hide_experience_overview;
        }
        if (op.hide_experience_location !== undefined) {
          nextConfig.experience.hide_location = op.hide_experience_location;
        }
        if (op.hide_experience_date !== undefined) {
          nextConfig.experience.hide_date = op.hide_experience_date;
        }
        if (op.hide_experience_technologies !== undefined) {
          nextConfig.experience.hide_technologies = op.hide_experience_technologies;
        }
        applied.push('Updated resume layout/style config');
        break;
      }
    }
  }

  return { data: nextData, config: nextConfig, applied };
}
