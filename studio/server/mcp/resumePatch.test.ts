import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, ResumeDataSchema } from '../../shared/schema.js';
import { computeResumeDiffs } from '../../shared/resumeDiff.js';
import { applyResumePatches } from './resumePatch.js';

describe('applyResumePatches', () => {
  const baseData = ResumeDataSchema.parse({
    name: 'Jordan Rivera',
    contact: { email: 'me@example.com', phone: '555-1111' },
    summary: 'Original summary',
    experience: [
      {
        company: 'Northwind Labs',
        hide: false,
        positions: [
          {
            title: 'Senior Software Engineer',
            startDate: 'Oct 2023',
            endDate: 'Present',
            responsibilities: ['Bullet A', 'Bullet B'],
          },
        ],
      },
      {
        company: 'Contoso Cloud',
        hide: false,
        positions: [
          {
            title: 'Software Engineer',
            startDate: 'Jun 2021',
            endDate: 'Sep 2023',
            responsibilities: ['Old bullet'],
          },
        ],
      },
    ],
    projects: [
      { name: 'Alpha', hide: false, items: ['Built Alpha'] },
      { name: 'Beta', hide: false, items: ['Built Beta'] },
    ],
    skills: [{ name: 'TypeScript', category: 'Programming Languages' }],
    education: [{ institution: 'State University', hide: false }],
  });

  it('applies multiple surgical edits without mutating the input object', () => {
    const { data, config, applied } = applyResumePatches(baseData, DEFAULT_CONFIG, [
      { op: 'set_headline', headline: 'Staff Backend Engineer' },
      { op: 'set_summary', summary: 'Tailored Staff Engineer summary' },
      {
        op: 'update_bullet',
        section: 'experience',
        name: 'Northwind Labs',
        bulletIndex: 0,
        text: 'Led high-scale TypeScript platform rewrite',
      },
      {
        op: 'add_bullet',
        section: 'projects',
        name: 'Alpha',
        text: 'Added WASM preview engine',
        index: 0,
      },
      { op: 'toggle_visibility', section: 'experience', name: 'Contoso Cloud', hide: true },
      { op: 'reorder_section', section: 'projects', namesInOrder: ['Beta', 'Alpha'] },
      { op: 'add_skills', category: 'Programming Languages', names: ['Rust', 'TypeScript'] },
      {
        op: 'update_config',
        template_name: 'ats-modern',
        accent_color: '#1d3557',
        hide_education: true,
      },
    ]);

    expect(baseData.summary).toBe('Original summary');
    expect(data.headline).toBe('Staff Backend Engineer');
    expect(data.summary).toBe('Tailored Staff Engineer summary');
    expect(data.experience[0].positions[0].responsibilities[0]).toBe(
      'Led high-scale TypeScript platform rewrite'
    );
    expect(data.experience[1].hide).toBe(true);
    expect(data.projects.map((p) => p.name)).toEqual(['Beta', 'Alpha']);
    expect(data.projects[1].items[0]).toBe('Added WASM preview engine');
    expect(data.skills.map((s) => s.name)).toEqual(['TypeScript', 'Rust']);
    expect(config.template_name).toBe('ats-modern');
    expect(config.cover_letter_template_name).toBe('ats-modern-cover-letter');
    expect(config.accent_color).toBe('1d3557');
    expect(config.education.hide).toBe(true);
    expect(applied.length).toBe(8);

    // computeResumeDiffs reports layout, reorder, and contact diffs accurately
    const withContact = applyResumePatches(data, config, [
      { op: 'update_contact', location: 'San Francisco, CA', website: 'https://tailored.example.com' },
    ]);
    expect(withContact.data.contact.location).toBe('San Francisco, CA');
    const diffs = computeResumeDiffs(baseData, DEFAULT_CONFIG, withContact.data, withContact.config);
    expect(diffs.some((d) => d.area === 'Template')).toBe(true);
    expect(diffs.some((d) => d.area === 'Headline')).toBe(true);
    expect(diffs.some((d) => d.area === 'Contact')).toBe(true);
    expect(diffs.some((d) => d.area === 'Layout')).toBe(true);
    expect(diffs.some((d) => d.area === 'Projects' && d.detail.includes('Reordered'))).toBe(true);
  });

  it('rejects out-of-range bullets, unknown entities, invalid colors, whitespace skills, unknown reorder names, and ambiguous targets', () => {
    expect(() =>
      applyResumePatches(baseData, DEFAULT_CONFIG, [
        { op: 'update_bullet', section: 'experience', name: 'Missing Co', bulletIndex: 0, text: 'x' },
      ])
    ).toThrow(/not found/i);

    expect(() =>
      applyResumePatches(baseData, DEFAULT_CONFIG, [
        { op: 'update_bullet', section: 'experience', name: 'Northwind Labs', bulletIndex: 9, text: 'x' },
      ])
    ).toThrow(/out of range/i);

    expect(() =>
      applyResumePatches(baseData, DEFAULT_CONFIG, [
        { op: 'update_config', accent_color: 'orange' },
      ])
    ).toThrow(/hex/i);

    expect(() =>
      applyResumePatches(baseData, DEFAULT_CONFIG, [
        { op: 'add_skills', category: 'Frontend', names: ['   '] },
      ])
    ).toThrow(/empty/i);

    expect(() =>
      applyResumePatches(baseData, DEFAULT_CONFIG, [
        { op: 'reorder_section', section: 'experience', namesInOrder: ['Nonexistent Co'] },
      ])
    ).toThrow(/not found/i);

    // Ambiguous duplicate employer name requires entryIndex
    const duplicateData = ResumeDataSchema.parse({
      ...baseData,
      experience: [
        ...baseData.experience,
        {
          company: 'Northwind Labs',
          hide: false,
          positions: [{ title: 'Intern', startDate: 'Jun 2020', endDate: 'Aug 2020', responsibilities: ['Intern work'] }],
        },
      ],
    });
    expect(() =>
      applyResumePatches(duplicateData, DEFAULT_CONFIG, [
        { op: 'toggle_visibility', section: 'experience', name: 'Northwind Labs', hide: true },
      ])
    ).toThrow(/Ambiguous/i);

    const disambiguated = applyResumePatches(duplicateData, DEFAULT_CONFIG, [
      { op: 'toggle_visibility', section: 'experience', name: 'Northwind Labs', entryIndex: 2, hide: true },
    ]);
    expect(disambiguated.data.experience[0].hide).toBe(false);
    expect(disambiguated.data.experience[2].hide).toBe(true);
  });
});
