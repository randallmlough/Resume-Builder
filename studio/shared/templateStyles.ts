import { z } from 'zod';
import { getTemplatePack, type TemplatePackId } from './templates.js';

export const FontWeightSchema = z.enum(['regular', 'medium', 'semibold', 'bold']);
export type FontWeight = z.infer<typeof FontWeightSchema>;

export const ResumePageFormattingSchema = z.object({
  marginX: z.number().min(0.3).max(1.2),
  marginTop: z.number().min(0.25).max(1.2),
  marginBottom: z.number().min(0.25).max(1.2),
  bodyFontSize: z.number().min(7.5).max(13),
  lineLeading: z.number().min(0.3).max(1.3),
  paragraphSpacing: z.number().min(0.25).max(1.5),
});

export const ResumeHeaderFormattingSchema = z.object({
  nameSize: z.number().min(14).max(32),
  nameWeight: FontWeightSchema,
  nameTracking: z.number().min(-0.08).max(0.25),
  headlineSize: z.number().min(8).max(16),
  headlineWeight: FontWeightSchema,
  headlineTracking: z.number().min(-0.06).max(0.2),
  contactSize: z.number().min(7).max(12),
  itemSpacing: z.number().min(1).max(14),
  spaceAfter: z.number().min(0).max(28),
});

export const ResumeSectionTitleFormattingSchema = z.object({
  fontSize: z.number().min(7.5).max(16),
  weight: FontWeightSchema,
  tracking: z.number().min(-0.04).max(0.25),
  spaceBefore: z.number().min(4).max(28),
  spaceAfter: z.number().min(2).max(20),
  ruleSpacing: z.number().min(1).max(10),
  ruleThickness: z.number().min(0).max(2),
});

export const ResumeEntryFormattingSchema = z.object({
  companySize: z.number().min(8.5).max(16),
  companyWeight: FontWeightSchema,
  roleSize: z.number().min(8).max(14),
  roleWeight: FontWeightSchema,
  metaSize: z.number().min(7).max(12),
  companySpacing: z.number().min(4).max(28),
  roleSpacing: z.number().min(2).max(22),
  overviewSpacing: z.number().min(1).max(16),
});

export const ResumeListFormattingSchema = z.object({
  fontSize: z.number().min(7.5).max(13),
  weight: FontWeightSchema,
  leading: z.number().min(0.3).max(1.3),
  tracking: z.number().min(-0.04).max(0.15),
  spaceBefore: z.number().min(0).max(16),
  spaceAfter: z.number().min(0).max(16),
  itemSpacing: z.number().min(0).max(16),
  indent: z.number().min(0).max(3),
  markerGap: z.number().min(0.5).max(2),
  markerSize: z.number().min(4).max(12),
});

export const ResumeSkillsFormattingSchema = z.object({
  fontSize: z.number().min(7.5).max(13),
  labelWeight: FontWeightSchema,
  rowSpacing: z.number().min(1).max(14),
});

export const ResumeProjectsFormattingSchema = z.object({
  titleSize: z.number().min(8).max(15),
  titleWeight: FontWeightSchema,
  metaSize: z.number().min(7).max(12),
  descriptionSize: z.number().min(7).max(12),
  descriptionLeading: z.number().min(0.3).max(1.3),
  descriptionSpaceBefore: z.number().min(0).max(16),
  descriptionSpaceAfter: z.number().min(0).max(16),
  projectSpacing: z.number().min(4).max(28),
});

export const ResumeFormattingSchema = z.object({
  page: ResumePageFormattingSchema,
  header: ResumeHeaderFormattingSchema,
  sectionTitle: ResumeSectionTitleFormattingSchema,
  entry: ResumeEntryFormattingSchema,
  projects: ResumeProjectsFormattingSchema,
  list: ResumeListFormattingSchema,
  skills: ResumeSkillsFormattingSchema,
});

export const CoverLetterPageFormattingSchema = z.object({
  marginX: z.number().min(0.35).max(1.25),
  marginTop: z.number().min(0.3).max(1.25),
  marginBottom: z.number().min(0.3).max(1.25),
});

export const CoverLetterHeaderFormattingSchema = z.object({
  nameSize: z.number().min(14).max(32),
  nameWeight: FontWeightSchema,
  nameTracking: z.number().min(-0.08).max(0.25),
  headlineSize: z.number().min(8).max(16),
  contactSize: z.number().min(7).max(12),
  itemSpacing: z.number().min(1).max(14),
  spaceAfter: z.number().min(4).max(36),
});

export const CoverLetterBodyFormattingSchema = z.object({
  fontSize: z.number().min(8).max(14),
  weight: FontWeightSchema,
  leading: z.number().min(0.35).max(1.4),
  tracking: z.number().min(-0.04).max(0.15),
  paragraphSpacing: z.number().min(4).max(24),
});

export const CoverLetterHeadingFormattingSchema = z.object({
  fontSize: z.number().min(8.5).max(16),
  weight: FontWeightSchema,
  tracking: z.number().min(-0.04).max(0.2),
  spaceBefore: z.number().min(4).max(28),
  spaceAfter: z.number().min(2).max(20),
});

export const CoverLetterListFormattingSchema = z.object({
  fontSize: z.number().min(8).max(14),
  leading: z.number().min(0.35).max(1.4),
  spaceBefore: z.number().min(0).max(20),
  spaceAfter: z.number().min(0).max(20),
  itemSpacing: z.number().min(1).max(18),
  indent: z.number().min(0).max(3),
  markerGap: z.number().min(0.2).max(1.5),
});

export const CoverLetterFormattingSchema = z.object({
  page: CoverLetterPageFormattingSchema,
  header: CoverLetterHeaderFormattingSchema,
  body: CoverLetterBodyFormattingSchema,
  heading: CoverLetterHeadingFormattingSchema,
  list: CoverLetterListFormattingSchema,
});

export const TemplateFormattingSchema = z.object({
  resume: ResumeFormattingSchema,
  coverLetter: CoverLetterFormattingSchema,
});

export const TemplateFormattingOverrideSchema = z.object({
  resume: z
    .object({
      page: ResumePageFormattingSchema.partial().optional(),
      header: ResumeHeaderFormattingSchema.partial().optional(),
      sectionTitle: ResumeSectionTitleFormattingSchema.partial().optional(),
      entry: ResumeEntryFormattingSchema.partial().optional(),
      projects: ResumeProjectsFormattingSchema.partial().optional(),
      list: ResumeListFormattingSchema.partial().optional(),
      skills: ResumeSkillsFormattingSchema.partial().optional(),
    })
    .optional(),
  coverLetter: z
    .object({
      page: CoverLetterPageFormattingSchema.partial().optional(),
      header: CoverLetterHeaderFormattingSchema.partial().optional(),
      body: CoverLetterBodyFormattingSchema.partial().optional(),
      heading: CoverLetterHeadingFormattingSchema.partial().optional(),
      list: CoverLetterListFormattingSchema.partial().optional(),
    })
    .optional(),
});

export type ResumeFormatting = z.infer<typeof ResumeFormattingSchema>;
export type CoverLetterFormatting = z.infer<typeof CoverLetterFormattingSchema>;
export type TemplateFormatting = z.infer<typeof TemplateFormattingSchema>;
export type TemplateFormattingOverride = z.infer<typeof TemplateFormattingOverrideSchema>;

export type ResumeFormattingSectionKey = keyof ResumeFormatting;
export type CoverLetterFormattingSectionKey = keyof CoverLetterFormatting;

export const DEFAULT_TEMPLATE_FORMATTING: Record<TemplatePackId, TemplateFormatting> = {
  'single-column': {
    resume: {
      page: {
        marginX: 0.52,
        marginTop: 0.52,
        marginBottom: 0.54,
        bodyFontSize: 9.6,
        lineLeading: 0.46,
        paragraphSpacing: 0.55,
      },
      header: {
        nameSize: 24.5,
        nameWeight: 'bold',
        nameTracking: 0,
        headlineSize: 10.5,
        headlineWeight: 'medium',
        headlineTracking: 0,
        contactSize: 9.4,
        itemSpacing: 5.5,
        spaceAfter: 2,
      },
      sectionTitle: {
        fontSize: 11.6,
        weight: 'regular',
        tracking: 0,
        spaceBefore: 19,
        spaceAfter: 8.5,
        ruleSpacing: 2.8,
        ruleThickness: 0.55,
      },
      entry: {
        companySize: 11.8,
        companyWeight: 'bold',
        roleSize: 9.7,
        roleWeight: 'bold',
        metaSize: 8.7,
        companySpacing: 16.5,
        roleSpacing: 10,
        overviewSpacing: 9.5,
      },
      list: {
        fontSize: 9.5,
        weight: 'regular',
        leading: 0.38,
        tracking: 0,
        spaceBefore: 5.5,
        spaceAfter: 0,
        itemSpacing: 7,
        indent: 0.85,
        markerGap: 0.55,
        markerSize: 7,
      },
      skills: {
        fontSize: 9.5,
        labelWeight: 'bold',
        rowSpacing: 4.8,
      },
      projects: {
        titleSize: 9.8,
        titleWeight: 'bold',
        metaSize: 9.1,
        descriptionSize: 8.8,
        descriptionLeading: 0.54,
        descriptionSpaceBefore: 2.5,
        descriptionSpaceAfter: 3,
        projectSpacing: 13,
      },
    },
    coverLetter: {
      page: {
        marginX: 0.78,
        marginTop: 0.58,
        marginBottom: 0.65,
      },
      header: {
        nameSize: 24,
        nameWeight: 'bold',
        nameTracking: 0,
        headlineSize: 10.5,
        contactSize: 9.4,
        itemSpacing: 5.5,
        spaceAfter: 20,
      },
      body: {
        fontSize: 10.3,
        weight: 'regular',
        leading: 0.68,
        tracking: 0,
        paragraphSpacing: 16.5,
      },
      heading: {
        fontSize: 11.2,
        weight: 'bold',
        tracking: 0,
        spaceBefore: 18,
        spaceAfter: 8,
      },
      list: {
        fontSize: 10.3,
        leading: 0.68,
        spaceBefore: 2,
        spaceAfter: 12,
        itemSpacing: 8,
        indent: 0.9,
        markerGap: 0.55,
      },
    },
  },
  'ats-modern': {
    resume: {
      page: {
        marginX: 0.6,
        marginTop: 0.5,
        marginBottom: 0.52,
        bodyFontSize: 9.5,
        lineLeading: 0.64,
        paragraphSpacing: 0.7,
      },
      header: {
        nameSize: 20.5,
        nameWeight: 'bold',
        nameTracking: -0.02,
        headlineSize: 10.5,
        headlineWeight: 'medium',
        headlineTracking: 0,
        contactSize: 8.7,
        itemSpacing: 5,
        spaceAfter: 6,
      },
      sectionTitle: {
        fontSize: 9.4,
        weight: 'bold',
        tracking: 0.09,
        spaceBefore: 14,
        spaceAfter: 7,
        ruleSpacing: 3.5,
        ruleThickness: 0.75,
      },
      entry: {
        companySize: 10.4,
        companyWeight: 'bold',
        roleSize: 9.7,
        roleWeight: 'semibold',
        metaSize: 9.0,
        companySpacing: 15,
        roleSpacing: 10,
        overviewSpacing: 7.5,
      },
      list: {
        fontSize: 9.4,
        weight: 'regular',
        leading: 0.64,
        tracking: 0,
        spaceBefore: 5,
        spaceAfter: 0,
        itemSpacing: 5.5,
        indent: 0.75,
        markerGap: 1.05,
        markerSize: 8,
      },
      skills: {
        fontSize: 9.4,
        labelWeight: 'bold',
        rowSpacing: 4.5,
      },
      projects: {
        titleSize: 9.7,
        titleWeight: 'bold',
        metaSize: 9.0,
        descriptionSize: 9.0,
        descriptionLeading: 0.64,
        descriptionSpaceBefore: 3,
        descriptionSpaceAfter: 5,
        projectSpacing: 15,
      },
    },
    coverLetter: {
      page: {
        marginX: 0.65,
        marginTop: 0.52,
        marginBottom: 0.62,
      },
      header: {
        nameSize: 20.5,
        nameWeight: 'bold',
        nameTracking: -0.02,
        headlineSize: 10.5,
        contactSize: 8.7,
        itemSpacing: 5,
        spaceAfter: 16,
      },
      body: {
        fontSize: 10.0,
        weight: 'regular',
        leading: 0.72,
        tracking: 0,
        paragraphSpacing: 12,
      },
      heading: {
        fontSize: 10.5,
        weight: 'semibold',
        tracking: 0,
        spaceBefore: 14,
        spaceAfter: 7,
      },
      list: {
        fontSize: 10.0,
        leading: 0.72,
        spaceBefore: 2,
        spaceAfter: 12,
        itemSpacing: 7.5,
        indent: 0.9,
        markerGap: 0.55,
      },
    },
  },
};

function mergeSection<T extends Record<string, unknown>>(base: T, override?: Partial<T>): T {
  if (!override) return { ...base };
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

export function resolveTemplateFormatting(
  config: {
    template_name?: string;
    template_styles?: Record<string, TemplateFormattingOverride>;
  },
  templateId?: TemplatePackId
): TemplateFormatting {
  const id = templateId ?? getTemplatePack(config.template_name).id;
  const base = DEFAULT_TEMPLATE_FORMATTING[id];
  const ov = config.template_styles?.[id];

  return {
    resume: {
      page: mergeSection(base.resume.page, ov?.resume?.page),
      header: mergeSection(base.resume.header, ov?.resume?.header),
      sectionTitle: mergeSection(base.resume.sectionTitle, ov?.resume?.sectionTitle),
      entry: mergeSection(base.resume.entry, ov?.resume?.entry),
      projects: mergeSection(base.resume.projects, ov?.resume?.projects),
      list: mergeSection(base.resume.list, ov?.resume?.list),
      skills: mergeSection(base.resume.skills, ov?.resume?.skills),
    },
    coverLetter: {
      page: mergeSection(base.coverLetter.page, ov?.coverLetter?.page),
      header: mergeSection(base.coverLetter.header, ov?.coverLetter?.header),
      body: mergeSection(base.coverLetter.body, ov?.coverLetter?.body),
      heading: mergeSection(base.coverLetter.heading, ov?.coverLetter?.heading),
      list: mergeSection(base.coverLetter.list, ov?.coverLetter?.list),
    },
  };
}

function diffSection<T extends Record<string, unknown>>(
  base: T,
  current: T
): Partial<T> | undefined {
  const out: Record<string, unknown> = {};
  let hasAny = false;
  for (const key of Object.keys(base)) {
    if (current[key] !== base[key]) {
      out[key] = current[key];
      hasAny = true;
    }
  }
  return hasAny ? (out as Partial<T>) : undefined;
}

function compactTemplateFormattingOverride(
  templateId: TemplatePackId,
  formatting: TemplateFormatting
): TemplateFormattingOverride | undefined {
  const base = DEFAULT_TEMPLATE_FORMATTING[templateId];

  const resumeOut: NonNullable<TemplateFormattingOverride['resume']> = {};
  let hasResume = false;
  for (const key of Object.keys(base.resume) as ResumeFormattingSectionKey[]) {
    const diff = diffSection(
      base.resume[key] as Record<string, unknown>,
      formatting.resume[key] as Record<string, unknown>
    );
    if (diff) {
      (resumeOut as Record<string, unknown>)[key] = diff;
      hasResume = true;
    }
  }

  const clOut: NonNullable<TemplateFormattingOverride['coverLetter']> = {};
  let hasCl = false;
  for (const key of Object.keys(base.coverLetter) as CoverLetterFormattingSectionKey[]) {
    const diff = diffSection(
      base.coverLetter[key] as Record<string, unknown>,
      formatting.coverLetter[key] as Record<string, unknown>
    );
    if (diff) {
      (clOut as Record<string, unknown>)[key] = diff;
      hasCl = true;
    }
  }

  if (!hasResume && !hasCl) return undefined;
  return {
    ...(hasResume ? { resume: resumeOut } : {}),
    ...(hasCl ? { coverLetter: clOut } : {}),
  };
}

export function updateTemplateFormatting<
  TConfig extends {
    template_name: string;
    template_styles?: Record<string, TemplateFormattingOverride>;
  },
>(
  config: TConfig,
  templateId: TemplatePackId,
  updater: (current: TemplateFormatting) => TemplateFormatting
): TConfig {
  const current = resolveTemplateFormatting(config, templateId);
  const nextFormatting = updater(current);
  const compacted = compactTemplateFormattingOverride(templateId, nextFormatting);

  const nextStyles = { ...(config.template_styles ?? {}) };
  if (compacted) {
    nextStyles[templateId] = compacted;
  } else {
    delete nextStyles[templateId];
  }

  return {
    ...config,
    template_styles: nextStyles,
  };
}

export function resetTemplateFormatting<
  TConfig extends {
    template_name: string;
    template_styles?: Record<string, TemplateFormattingOverride>;
  },
>(
  config: TConfig,
  templateId: TemplatePackId,
  scope?:
    | { doc: 'resume'; section?: ResumeFormattingSectionKey }
    | { doc: 'coverLetter'; section?: CoverLetterFormattingSectionKey }
): TConfig {
  if (!scope) {
    const nextStyles = { ...(config.template_styles ?? {}) };
    delete nextStyles[templateId];
    return { ...config, template_styles: nextStyles };
  }

  const base = DEFAULT_TEMPLATE_FORMATTING[templateId];
  return updateTemplateFormatting(config, templateId, (current) => {
    if (scope.doc === 'resume') {
      if (!scope.section) {
        return { ...current, resume: structuredClone(base.resume) };
      }
      return {
        ...current,
        resume: {
          ...current.resume,
          [scope.section]: { ...base.resume[scope.section] },
        },
      };
    }

    if (!scope.section) {
      return { ...current, coverLetter: structuredClone(base.coverLetter) };
    }
    return {
      ...current,
      coverLetter: {
        ...current.coverLetter,
        [scope.section]: { ...base.coverLetter[scope.section] },
      },
    };
  });
}

export function hasCustomFormatting(
  config: {
    template_name?: string;
    template_styles?: Record<string, TemplateFormattingOverride>;
  },
  templateId: TemplatePackId,
  scope?:
    | { doc: 'resume'; section?: ResumeFormattingSectionKey }
    | { doc: 'coverLetter'; section?: CoverLetterFormattingSectionKey }
): boolean {
  const ov = config.template_styles?.[templateId];
  if (!ov) return false;
  if (!scope) {
    return Boolean(
      (ov.resume && Object.keys(ov.resume).length > 0) ||
        (ov.coverLetter && Object.keys(ov.coverLetter).length > 0)
    );
  }
  if (scope.doc === 'resume') {
    if (!ov.resume) return false;
    if (!scope.section) return Object.keys(ov.resume).length > 0;
    const sec = ov.resume[scope.section];
    return Boolean(sec && Object.keys(sec).length > 0);
  }
  if (!ov.coverLetter) return false;
  if (!scope.section) return Object.keys(ov.coverLetter).length > 0;
  const sec = ov.coverLetter[scope.section];
  return Boolean(sec && Object.keys(sec).length > 0);
}
