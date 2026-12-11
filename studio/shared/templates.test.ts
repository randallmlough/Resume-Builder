import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from './schema.js';
import {
  applyTemplatePackToConfig,
  getTemplatePack,
  isJobSubmitted,
  isValidTemplateId,
} from './templates.js';

describe('templates registry & submission rules', () => {
  it('resolves template packs by resume id, cover letter id, or fallback', () => {
    expect(getTemplatePack('single-column').id).toBe('single-column');
    expect(getTemplatePack('cover-letter').id).toBe('single-column');
    expect(getTemplatePack('ats-modern').id).toBe('ats-modern');
    expect(getTemplatePack('ats-modern-cover-letter').id).toBe('ats-modern');
    expect(getTemplatePack('unknown-template').id).toBe('single-column');

    expect(isValidTemplateId('single-column')).toBe(true);
    expect(isValidTemplateId('ats-modern')).toBe(true);
    expect(isValidTemplateId('other')).toBe(false);
  });

  it('pairs resume & cover letter templates and swaps default colors while preserving custom colors', () => {
    const switched = applyTemplatePackToConfig(DEFAULT_CONFIG, 'ats-modern');
    expect(switched.template_name).toBe('ats-modern');
    expect(switched.cover_letter_template_name).toBe('ats-modern-cover-letter');
    expect(switched.accent_color).toBe('1e3a5f');
    expect(switched.muted_color).toBe('4b5563');

    const backToClassic = applyTemplatePackToConfig(switched, 'single-column');
    expect(backToClassic.template_name).toBe('single-column');
    expect(backToClassic.cover_letter_template_name).toBe('cover-letter');
    expect(backToClassic.accent_color).toBe('1f79c7');
    expect(backToClassic.muted_color).toBe('5a5a5a');

    // Custom accent color should NOT be overwritten on template switch
    const customAccent = { ...DEFAULT_CONFIG, accent_color: '8c2d3b' };
    const customSwitched = applyTemplatePackToConfig(customAccent, 'ats-modern');
    expect(customSwitched.accent_color).toBe('8c2d3b');
    expect(customSwitched.muted_color).toBe('4b5563');
  });

  it('treats saved/tailoring without appliedAt as unsubmitted and all other stages/appliedAt as submitted', () => {
    expect(isJobSubmitted({ stage: 'saved', appliedAt: null })).toBe(false);
    expect(isJobSubmitted({ stage: 'tailoring', appliedAt: null })).toBe(false);
    expect(isJobSubmitted({ stage: 'tailoring', appliedAt: '2026-12-01T00:00:00.000Z' })).toBe(true);
    expect(isJobSubmitted({ stage: 'applied', appliedAt: null })).toBe(true);
    expect(isJobSubmitted({ stage: 'interviewing', appliedAt: null })).toBe(true);
    expect(isJobSubmitted({ stage: 'offer', appliedAt: null })).toBe(true);
    expect(isJobSubmitted({ stage: 'archived', appliedAt: null })).toBe(true);
  });
});
