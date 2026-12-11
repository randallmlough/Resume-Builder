import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from './schema.js';
import { applyTemplatePackToConfig } from './templates.js';
import {
  DEFAULT_TEMPLATE_FORMATTING,
  hasCustomFormatting,
  resetTemplateFormatting,
  resolveTemplateFormatting,
  updateTemplateFormatting,
} from './templateStyles.js';

describe('per-template formatting overrides', () => {
  it('stores formatting overrides independently per template pack', () => {
    // Customize Modern ATS resume list spacing and cover letter body size
    const withModernCustom = updateTemplateFormatting(DEFAULT_CONFIG, 'ats-modern', (cur) => ({
      ...cur,
      resume: {
        ...cur.resume,
        list: { ...cur.resume.list, itemSpacing: 8.5, fontSize: 10.2 },
      },
      coverLetter: {
        ...cur.coverLetter,
        body: { ...cur.coverLetter.body, fontSize: 11.4, leading: 0.8 },
      },
    }));

    expect(hasCustomFormatting(withModernCustom, 'ats-modern')).toBe(true);
    expect(hasCustomFormatting(withModernCustom, 'ats-modern', { doc: 'resume', section: 'list' })).toBe(
      true
    );
    expect(
      hasCustomFormatting(withModernCustom, 'ats-modern', { doc: 'coverLetter', section: 'body' })
    ).toBe(true);
    expect(hasCustomFormatting(withModernCustom, 'single-column')).toBe(false);

    // Classic Editorial defaults remain untouched
    const classicResolved = resolveTemplateFormatting(withModernCustom, 'single-column');
    expect(classicResolved).toEqual(DEFAULT_TEMPLATE_FORMATTING['single-column']);

    // Customize Classic Editorial independently, then switch templates back and forth
    const withBothCustom = updateTemplateFormatting(withModernCustom, 'single-column', (cur) => ({
      ...cur,
      resume: {
        ...cur.resume,
        header: { ...cur.resume.header, nameSize: 22, nameTracking: 0.04 },
      },
    }));

    const switchedToModern = applyTemplatePackToConfig(withBothCustom, 'ats-modern');
    expect(resolveTemplateFormatting(switchedToModern).resume.list.itemSpacing).toBe(8.5);
    expect(resolveTemplateFormatting(switchedToModern).coverLetter.body.fontSize).toBe(11.4);

    const switchedBackToClassic = applyTemplatePackToConfig(switchedToModern, 'single-column');
    expect(resolveTemplateFormatting(switchedBackToClassic).resume.header.nameSize).toBe(22);
    expect(resolveTemplateFormatting(switchedBackToClassic).resume.header.nameTracking).toBe(0.04);
  });

  it('compacts overrides when set back to defaults and resets by section or template', () => {
    const edited = updateTemplateFormatting(DEFAULT_CONFIG, 'ats-modern', (cur) => ({
      ...cur,
      resume: {
        ...cur.resume,
        page: { ...cur.resume.page, bodyFontSize: 10.5 },
        sectionTitle: { ...cur.resume.sectionTitle, tracking: 0.14 },
      },
      coverLetter: {
        ...cur.coverLetter,
        heading: { ...cur.coverLetter.heading, spaceBefore: 18 },
      },
    }));

    // Section-level reset removes only that section override
    const afterSectionReset = resetTemplateFormatting(edited, 'ats-modern', {
      doc: 'resume',
      section: 'page',
    });
    expect(
      hasCustomFormatting(afterSectionReset, 'ats-modern', { doc: 'resume', section: 'page' })
    ).toBe(false);
    expect(
      hasCustomFormatting(afterSectionReset, 'ats-modern', {
        doc: 'resume',
        section: 'sectionTitle',
      })
    ).toBe(true);
    expect(
      hasCustomFormatting(afterSectionReset, 'ats-modern', {
        doc: 'coverLetter',
        section: 'heading',
      })
    ).toBe(true);

    // Full template reset clears all overrides for that template
    const afterFullReset = resetTemplateFormatting(afterSectionReset, 'ats-modern');
    expect(hasCustomFormatting(afterFullReset, 'ats-modern')).toBe(false);
    expect(afterFullReset.template_styles['ats-modern']).toBeUndefined();
  });

  it('stores and resets per-template projects & description spacing independently', () => {
    const updated = updateTemplateFormatting(DEFAULT_CONFIG, 'ats-modern', (cur) => ({
      ...cur,
      resume: {
        ...cur.resume,
        projects: {
          ...cur.resume.projects,
          descriptionSpaceBefore: 6,
          descriptionSpaceAfter: 9.5,
          projectSpacing: 20,
        },
      },
    }));

    expect(
      hasCustomFormatting(updated, 'ats-modern', { doc: 'resume', section: 'projects' })
    ).toBe(true);
    expect(
      hasCustomFormatting(updated, 'single-column', { doc: 'resume', section: 'projects' })
    ).toBe(false);
    expect(resolveTemplateFormatting(updated, 'ats-modern').resume.projects.descriptionSpaceBefore).toBe(
      6
    );
    expect(resolveTemplateFormatting(updated, 'ats-modern').resume.projects.descriptionSpaceAfter).toBe(
      9.5
    );
    expect(
      resolveTemplateFormatting(updated, 'single-column').resume.projects.descriptionSpaceAfter
    ).toBe(DEFAULT_TEMPLATE_FORMATTING['single-column'].resume.projects.descriptionSpaceAfter);

    const resetProjects = resetTemplateFormatting(updated, 'ats-modern', {
      doc: 'resume',
      section: 'projects',
    });
    expect(
      hasCustomFormatting(resetProjects, 'ats-modern', { doc: 'resume', section: 'projects' })
    ).toBe(false);
  });
});
