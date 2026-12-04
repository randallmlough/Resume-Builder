import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, ResumeDataSchema } from '../../shared/schema.js';
import { applyResumePatches } from './resumePatch.js';

describe('applyResumePatches', () => {
  const baseData = ResumeDataSchema.parse({
    name: 'Randall Lough',
    contact: { email: 'me@example.com', phone: '555-1111' },
    summary: 'Original summary',
    experience: [
      {
        company: 'Duckbill',
        hide: false,
        positions: [
          {
            title: 'Senior Software Engineer',
            startDate: 'Oct 2025',
            endDate: 'Jul 2026',
            responsibilities: ['Bullet A', 'Bullet B'],
          },
        ],
      },
      {
        company: 'Beam',
        hide: false,
        positions: [
          {
            title: 'Software Engineer',
            startDate: 'Jun 2021',
            endDate: 'Mar 2023',
            responsibilities: ['Beam bullet'],
          },
        ],
      },
    ],
    projects: [
      { name: 'Camelot', hide: false, items: ['SwiftUI app'] },
      { name: "Don't Forget", hide: true, items: ['Offline PowerSync'] },
    ],
    education: [{ institution: 'University of Arizona', degree: 'BS', startDate: '2009', endDate: '2012', hide: false }],
    skills: [{ name: 'TypeScript', category: 'Programming Languages' }],
  });

  it('applies multiple surgical edits without clobbering unrelated fields', () => {
    const res = applyResumePatches(baseData, DEFAULT_CONFIG, [
      { op: 'set_summary', summary: 'Tailored AI Engineer summary' },
      { op: 'toggle_visibility', section: 'experience', name: 'Beam', hide: true },
      { op: 'toggle_visibility', section: 'projects', name: "Don't Forget", hide: false },
      { op: 'update_bullet', section: 'experience', name: 'Duckbill', bulletIndex: 0, text: 'Rebuilt AI agent UI' },
      { op: 'add_bullet', section: 'projects', name: "Don't Forget", text: 'Added E2E tests', index: 0 },
      { op: 'reorder_section', section: 'projects', namesInOrder: ["Don't Forget", 'Camelot'] },
      { op: 'add_skills', category: 'AI & Developer Productivity', names: ['MCP', 'Playwright'] },
      { op: 'update_config', accent_color: '#1f6f54', hide_experience_technologies: false },
    ]);

    expect(res.data.summary).toBe('Tailored AI Engineer summary');
    expect(res.data.experience[1].hide).toBe(true);
    expect(res.data.experience[0].positions[0].responsibilities[0]).toBe('Rebuilt AI agent UI');
    expect(res.data.experience[0].positions[0].responsibilities[1]).toBe('Bullet B');
    expect(res.data.projects[0].name).toBe("Don't Forget");
    expect(res.data.projects[0].hide).toBe(false);
    expect(res.data.projects[0].items).toEqual(['Added E2E tests', 'Offline PowerSync']);
    expect(res.data.skills.map((s) => s.name)).toEqual(['TypeScript', 'MCP', 'Playwright']);
    expect(res.config.accent_color).toBe('1f6f54');
    expect(res.config.experience.hide_technologies).toBe(false);
    expect(res.applied.length).toBe(8);
  });

  it('throws clear errors on unknown company or out-of-range bullet index', () => {
    expect(() =>
      applyResumePatches(baseData, DEFAULT_CONFIG, [
        { op: 'update_bullet', section: 'experience', name: 'NoSuchCo', bulletIndex: 0, text: 'x' },
      ])
    ).toThrow(/not found/i);

    expect(() =>
      applyResumePatches(baseData, DEFAULT_CONFIG, [
        { op: 'update_bullet', section: 'experience', name: 'Duckbill', bulletIndex: 9, text: 'x' },
      ])
    ).toThrow(/out of range/i);
  });
});
