import type { ResumeConfig } from './schema.js';

export type TemplatePackId = 'single-column' | 'ats-modern';

export interface TemplatePack {
  id: TemplatePackId;
  name: string;
  tagline: string;
  description: string;
  resumeTemplate: TemplatePackId;
  coverLetterTemplate: string;
  defaultAccentColor: string;
  defaultMutedColor: string;
  fontSummary: string;
}

export const DEFAULT_TEMPLATE_ID: TemplatePackId = 'single-column';

export const TEMPLATE_PACKS: readonly TemplatePack[] = [
  {
    id: 'single-column',
    name: 'Classic Editorial',
    tagline: 'Centered serif header · Merriweather',
    description:
      'Traditional centered small-caps serif header with Merriweather typography and crisp section rules.',
    resumeTemplate: 'single-column',
    coverLetterTemplate: 'cover-letter',
    defaultAccentColor: '1f79c7',
    defaultMutedColor: '5a5a5a',
    fontSummary: 'Merriweather & Merriweather Sans',
  },
  {
    id: 'ats-modern',
    name: 'Modern ATS',
    tagline: 'Left-aligned sans-serif · Inter · Stacked roles',
    description:
      'ATS-optimized single-column hierarchy with Inter typography, left-aligned header, stacked promotion grouping, and compact left-aligned skills.',
    resumeTemplate: 'ats-modern',
    coverLetterTemplate: 'ats-modern-cover-letter',
    defaultAccentColor: '1e3a5f',
    defaultMutedColor: '4b5563',
    fontSummary: 'Inter',
  },
] as const;

export function isValidTemplateId(id: string | null | undefined): id is TemplatePackId {
  return id === 'single-column' || id === 'ats-modern';
}

export function getTemplatePack(templateName?: string | null): TemplatePack {
  const normalized = (templateName ?? '').trim().toLowerCase();
  const match = TEMPLATE_PACKS.find(
    (pack) =>
      pack.id === normalized ||
      pack.resumeTemplate === normalized ||
      pack.coverLetterTemplate === normalized
  );
  return match ?? TEMPLATE_PACKS[0];
}

export function applyTemplatePackToConfig(
  config: ResumeConfig,
  templateId: TemplatePackId
): ResumeConfig {
  const prevPack = getTemplatePack(config.template_name);
  const nextPack = getTemplatePack(templateId);

  const shouldSwapAccent =
    config.accent_color.trim().toLowerCase() === prevPack.defaultAccentColor.toLowerCase();
  const shouldSwapMuted =
    config.muted_color.trim().toLowerCase() === prevPack.defaultMutedColor.toLowerCase();

  return {
    ...config,
    template_name: nextPack.resumeTemplate,
    cover_letter_template_name: nextPack.coverLetterTemplate,
    accent_color: shouldSwapAccent ? nextPack.defaultAccentColor : config.accent_color,
    muted_color: shouldSwapMuted ? nextPack.defaultMutedColor : config.muted_color,
  };
}

export const UNSUBMITTED_STAGES = ['saved', 'tailoring'] as const;

export function isJobSubmitted(job: { stage: string; appliedAt?: string | null }): boolean {
  if (job.appliedAt) return true;
  return !(UNSUBMITTED_STAGES as readonly string[]).includes(job.stage);
}
