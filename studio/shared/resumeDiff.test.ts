import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, ResumeDataSchema } from './schema.js';
import { applyTemplatePackToConfig } from './templates.js';
import { updateTemplateFormatting } from './templateStyles.js';
import { computeResumeDiffs, pullUpdatesFromMaster } from './resumeDiff.js';

describe('resumeDiff & Master sync', () => {
  const master = ResumeDataSchema.parse({
    name: 'Alex Rivera',
    summary: 'Master summary',
    experience: [
      { company: 'Northwind Labs', hide: false, positions: [{ title: 'Senior SWE', startDate: '2023', endDate: 'Present', responsibilities: ['Master bullet'] }] },
      { company: 'Contoso Cloud', hide: false, positions: [{ title: 'SWE', startDate: '2020', endDate: '2022', responsibilities: ['Built CLI'] }] },
    ],
    projects: [
      { name: 'Pulse Tracker', hide: false, items: ['TypeScript'] },
      { name: 'Task Sync', hide: true, items: ['SQLite'] },
    ],
    education: [{ institution: 'State University', degree: 'BS', startDate: '2016', endDate: '2020', hide: false }],
    skills: [{ name: 'TypeScript', category: 'Programming Languages' }],
  });

  it('detects summary, visibility, bullet, and color differences against Master', () => {
    const roleData = ResumeDataSchema.parse({
      ...master,
      summary: 'Tailored Frontend summary',
      experience: [
        master.experience[0],
        { ...master.experience[1], hide: true },
      ],
      projects: [
        master.projects[0],
        { ...master.projects[1], hide: false },
      ],
    });
    const roleConfig = { ...DEFAULT_CONFIG, accent_color: '1f6f54' };

    const diffs = computeResumeDiffs(master, DEFAULT_CONFIG, roleData, roleConfig);
    expect(diffs.map((d) => d.area)).toContain('Summary');
    expect(diffs.map((d) => d.area)).toContain('Colors');
    expect(diffs.some((d) => d.detail === 'Hidden: Contoso Cloud')).toBe(true);
    expect(diffs.some((d) => d.detail === 'Shown: Task Sync')).toBe(true);
  });

  it('pulls updated bullets from Master while preserving role visibility overrides and summary', () => {
    const updatedMaster = ResumeDataSchema.parse({
      ...master,
      experience: [
        { ...master.experience[0], positions: [{ title: 'Senior SWE', startDate: '2023', endDate: 'Present', responsibilities: ['Updated Master bullet'] }] },
        master.experience[1],
      ],
    });
    const roleData = ResumeDataSchema.parse({
      ...master,
      summary: 'Custom role summary',
      experience: [master.experience[0], { ...master.experience[1], hide: true }],
      projects: [master.projects[0], { ...master.projects[1], hide: false }],
    });

    const synced = pullUpdatesFromMaster(updatedMaster, roleData, true);
    expect(synced.summary).toBe('Custom role summary');
    expect(synced.experience[0].positions[0].responsibilities[0]).toBe('Updated Master bullet');
    expect(synced.experience[1].hide).toBe(true);
    expect(synced.projects[1].hide).toBe(false);
  });

  it('detects template, headline, and contact location differences and preserves custom headline on sync', () => {
    const masterWithHeadline = ResumeDataSchema.parse({
      ...master,
      headline: 'Senior Software Engineer',
      contact: { location: 'Seattle, WA' },
    });
    const roleData = ResumeDataSchema.parse({
      ...masterWithHeadline,
      headline: 'Staff Platform Engineer',
      contact: { location: 'Remote' },
    });
    const roleConfig = applyTemplatePackToConfig(DEFAULT_CONFIG, 'ats-modern');

    const diffs = computeResumeDiffs(masterWithHeadline, DEFAULT_CONFIG, roleData, roleConfig);
    expect(diffs.some((d) => d.area === 'Template' && d.detail.includes('Modern ATS'))).toBe(true);
    expect(diffs.some((d) => d.area === 'Headline')).toBe(true);
    expect(diffs.some((d) => d.area === 'Contact' && d.detail.includes('location'))).toBe(true);

    const synced = pullUpdatesFromMaster(
      ResumeDataSchema.parse({ ...masterWithHeadline, headline: 'Updated Master Headline' }),
      roleData,
      true
    );
    expect(synced.headline).toBe('Staff Platform Engineer');

    // Same template with customized formatting reports a Formatting diff
    const customFormattedRoleConfig = updateTemplateFormatting(
      DEFAULT_CONFIG,
      'single-column',
      (cur) => ({
        ...cur,
        resume: { ...cur.resume, list: { ...cur.resume.list, itemSpacing: 6 } },
      })
    );
    const fmtDiffs = computeResumeDiffs(
      masterWithHeadline,
      DEFAULT_CONFIG,
      masterWithHeadline,
      customFormattedRoleConfig
    );
    expect(fmtDiffs.some((d) => d.area === 'Formatting')).toBe(true);
  });
});
