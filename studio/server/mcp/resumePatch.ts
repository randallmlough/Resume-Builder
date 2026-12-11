import { z } from 'zod';
import type { ResumeConfig, ResumeData } from '../../shared/schema.js';
import { applyTemplatePackToConfig } from '../../shared/templates.js';
import { TemplateFormattingOverrideSchema } from '../../shared/templateStyles.js';

const HexColorSchema = z
  .string()
  .trim()
  .regex(/^#?[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex value (e.g. "1f79c7" or "#1f79c7")');

const NonEmptyTrimmedString = z.string().trim().min(1, 'Value cannot be empty or whitespace');

export const ResumePatchOpSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('set_headline'),
    headline: z.string(),
  }),
  z.object({
    op: z.literal('set_summary'),
    summary: z.string(),
  }),
  z.object({
    op: z.literal('update_contact'),
    email: z.string().optional(),
    phone: z.string().optional(),
    location: z.string().optional(),
    linkedin: z.string().optional(),
    github: z.string().optional(),
    website: z.string().optional(),
  }),
  z.object({
    op: z.literal('toggle_visibility'),
    section: z.enum(['experience', 'projects', 'education']),
    name: NonEmptyTrimmedString.optional(),
    entryIndex: z.number().int().min(0).optional(),
    hide: z.boolean(),
  }),
  z.object({
    op: z.literal('update_bullet'),
    section: z.enum(['experience', 'projects']),
    name: NonEmptyTrimmedString.optional(),
    entryIndex: z.number().int().min(0).optional(),
    roleTitle: NonEmptyTrimmedString.optional(),
    positionIndex: z.number().int().min(0).optional(),
    bulletIndex: z.number().int().min(0),
    text: NonEmptyTrimmedString,
  }),
  z.object({
    op: z.literal('add_bullet'),
    section: z.enum(['experience', 'projects']),
    name: NonEmptyTrimmedString.optional(),
    entryIndex: z.number().int().min(0).optional(),
    roleTitle: NonEmptyTrimmedString.optional(),
    positionIndex: z.number().int().min(0).optional(),
    text: NonEmptyTrimmedString,
    index: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal('remove_bullet'),
    section: z.enum(['experience', 'projects']),
    name: NonEmptyTrimmedString.optional(),
    entryIndex: z.number().int().min(0).optional(),
    roleTitle: NonEmptyTrimmedString.optional(),
    positionIndex: z.number().int().min(0).optional(),
    bulletIndex: z.number().int().min(0),
  }),
  z.object({
    op: z.literal('reorder_section'),
    section: z.enum(['experience', 'projects']),
    namesInOrder: z.array(NonEmptyTrimmedString).min(1),
  }),
  z.object({
    op: z.literal('add_skills'),
    category: NonEmptyTrimmedString,
    names: z.array(NonEmptyTrimmedString).min(1),
  }),
  z.object({
    op: z.literal('remove_skills'),
    names: z.array(NonEmptyTrimmedString).min(1),
  }),
  z.object({
    op: z.literal('update_config'),
    template_name: z.enum(['single-column', 'ats-modern']).optional(),
    template_styles: z.record(z.string(), TemplateFormattingOverrideSchema).optional(),
    accent_color: HexColorSchema.optional(),
    muted_color: HexColorSchema.optional(),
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

function resolveEntry<T>(
  items: T[],
  getLabel: (item: T) => string,
  name: string | undefined,
  entryIndex: number | undefined,
  kind: string
): T {
  if (entryIndex !== undefined) {
    if (entryIndex < 0 || entryIndex >= items.length) {
      throw new Error(
        `${kind} entryIndex ${entryIndex} out of range (0..${Math.max(0, items.length - 1)})`
      );
    }
    const item = items[entryIndex];
    if (name !== undefined && !matchesName(getLabel(item), name)) {
      throw new Error(
        `${kind} entryIndex ${entryIndex} is "${getLabel(item)}", which does not match name "${name}"`
      );
    }
    return item;
  }

  if (!name) {
    throw new Error(`Specify either name or entryIndex to select a ${kind.toLowerCase()}.`);
  }

  const matchedIndices: number[] = [];
  for (let i = 0; i < items.length; i++) {
    if (matchesName(getLabel(items[i]), name)) {
      matchedIndices.push(i);
    }
  }

  if (matchedIndices.length === 0) {
    throw new Error(`${kind} not found: "${name}"`);
  }
  if (matchedIndices.length > 1) {
    throw new Error(
      `Ambiguous ${kind.toLowerCase()} "${name}" matches multiple entries (indices ${matchedIndices.join(', ')}); pass entryIndex to disambiguate.`
    );
  }
  return items[matchedIndices[0]];
}

function resolvePosition(
  job: ResumeData['experience'][number],
  roleTitle: string | undefined,
  positionIndex: number | undefined
): ResumeData['experience'][number]['positions'][number] {
  if (positionIndex !== undefined) {
    if (positionIndex < 0 || positionIndex >= job.positions.length) {
      throw new Error(
        `Position index ${positionIndex} out of range (0..${Math.max(0, job.positions.length - 1)}) at "${job.company}"`
      );
    }
    const pos = job.positions[positionIndex];
    if (roleTitle !== undefined && !matchesName(pos.title, roleTitle)) {
      throw new Error(
        `Position index ${positionIndex} at "${job.company}" is "${pos.title}", not "${roleTitle}"`
      );
    }
    return pos;
  }

  if (roleTitle !== undefined) {
    const matchedIndices: number[] = [];
    for (let i = 0; i < job.positions.length; i++) {
      if (matchesName(job.positions[i].title, roleTitle)) {
        matchedIndices.push(i);
      }
    }
    if (matchedIndices.length === 0) {
      throw new Error(`Position "${roleTitle}" not found at "${job.company}"`);
    }
    if (matchedIndices.length > 1) {
      throw new Error(
        `Ambiguous position "${roleTitle}" at "${job.company}" matches indices ${matchedIndices.join(', ')}; pass positionIndex to disambiguate.`
      );
    }
    return job.positions[matchedIndices[0]];
  }

  if (job.positions.length === 0) {
    throw new Error(`No positions found at "${job.company}"`);
  }
  if (job.positions.length > 1) {
    throw new Error(
      `"${job.company}" has ${job.positions.length} positions; specify roleTitle or positionIndex to disambiguate.`
    );
  }
  return job.positions[0];
}

export function applyResumePatches(
  data: ResumeData,
  config: ResumeConfig,
  operations: ResumePatchOp[]
): { data: ResumeData; config: ResumeConfig; applied: string[] } {
  const nextData: ResumeData = structuredClone(data);
  const nextConfig: ResumeConfig = structuredClone(config);
  const applied: string[] = [];

  for (const rawOp of operations) {
    const op = ResumePatchOpSchema.parse(rawOp);

    switch (op.op) {
      case 'set_headline': {
        nextData.headline = op.headline;
        applied.push('Updated target headline');
        break;
      }

      case 'set_summary': {
        nextData.summary = op.summary;
        applied.push('Updated summary');
        break;
      }

      case 'update_contact': {
        if (op.email !== undefined) nextData.contact.email = op.email;
        if (op.phone !== undefined) nextData.contact.phone = op.phone;
        if (op.location !== undefined) nextData.contact.location = op.location;
        if (op.linkedin !== undefined) nextData.contact.linkedin = op.linkedin;
        if (op.github !== undefined) nextData.contact.github = op.github;
        if (op.website !== undefined) nextData.contact.website = op.website;
        applied.push('Updated contact details');
        break;
      }

      case 'toggle_visibility': {
        if (op.section === 'experience') {
          const job = resolveEntry(
            nextData.experience,
            (j) => j.company,
            op.name,
            op.entryIndex,
            'Experience company'
          );
          job.hide = op.hide;
          applied.push(`${op.hide ? 'Hid' : 'Showed'} experience "${job.company}"`);
        } else if (op.section === 'projects') {
          const proj = resolveEntry(
            nextData.projects,
            (p) => p.name,
            op.name,
            op.entryIndex,
            'Project'
          );
          proj.hide = op.hide;
          applied.push(`${op.hide ? 'Hid' : 'Showed'} project "${proj.name}"`);
        } else {
          const edu = resolveEntry(
            nextData.education,
            (e) => e.institution,
            op.name,
            op.entryIndex,
            'Education institution'
          );
          edu.hide = op.hide;
          applied.push(`${op.hide ? 'Hid' : 'Showed'} education "${edu.institution}"`);
        }
        break;
      }

      case 'update_bullet': {
        if (op.section === 'experience') {
          const job = resolveEntry(
            nextData.experience,
            (j) => j.company,
            op.name,
            op.entryIndex,
            'Experience company'
          );
          const pos = resolvePosition(job, op.roleTitle, op.positionIndex);
          if (op.bulletIndex >= pos.responsibilities.length) {
            throw new Error(
              `Bullet index ${op.bulletIndex} out of range (0..${pos.responsibilities.length - 1}) for "${job.company} / ${pos.title}"`
            );
          }
          pos.responsibilities[op.bulletIndex] = op.text;
          applied.push(`Updated bullet #${op.bulletIndex} at "${job.company} — ${pos.title}"`);
        } else {
          const proj = resolveEntry(
            nextData.projects,
            (p) => p.name,
            op.name,
            op.entryIndex,
            'Project'
          );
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
          const job = resolveEntry(
            nextData.experience,
            (j) => j.company,
            op.name,
            op.entryIndex,
            'Experience company'
          );
          const pos = resolvePosition(job, op.roleTitle, op.positionIndex);
          const idx =
            op.index !== undefined
              ? Math.min(op.index, pos.responsibilities.length)
              : pos.responsibilities.length;
          pos.responsibilities.splice(idx, 0, op.text);
          applied.push(`Added bullet at index ${idx} for "${job.company} — ${pos.title}"`);
        } else {
          const proj = resolveEntry(
            nextData.projects,
            (p) => p.name,
            op.name,
            op.entryIndex,
            'Project'
          );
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
          const job = resolveEntry(
            nextData.experience,
            (j) => j.company,
            op.name,
            op.entryIndex,
            'Experience company'
          );
          const pos = resolvePosition(job, op.roleTitle, op.positionIndex);
          if (op.bulletIndex >= pos.responsibilities.length) {
            throw new Error(`Bullet index ${op.bulletIndex} out of range`);
          }
          pos.responsibilities.splice(op.bulletIndex, 1);
          applied.push(`Removed bullet #${op.bulletIndex} from "${job.company} — ${pos.title}"`);
        } else {
          const proj = resolveEntry(
            nextData.projects,
            (p) => p.name,
            op.name,
            op.entryIndex,
            'Project'
          );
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
            if (idx === -1) {
              throw new Error(`Experience company not found for reorder: "${targetName}"`);
            }
            ordered.push(...remaining.splice(idx, 1));
          }
          nextData.experience = [...ordered, ...remaining];
          applied.push(`Reordered experience (${op.namesInOrder.join(', ')})`);
        } else {
          const ordered: typeof nextData.projects = [];
          const remaining = [...nextData.projects];
          for (const targetName of op.namesInOrder) {
            const idx = remaining.findIndex((p) => matchesName(p.name, targetName));
            if (idx === -1) {
              throw new Error(`Project not found for reorder: "${targetName}"`);
            }
            ordered.push(...remaining.splice(idx, 1));
          }
          nextData.projects = [...ordered, ...remaining];
          applied.push(`Reordered projects (${op.namesInOrder.join(', ')})`);
        }
        break;
      }

      case 'add_skills': {
        const existingLower = new Set(
          nextData.skills.map(
            (s) => `${(s.category || 'Other').toLowerCase()}::${s.name.toLowerCase()}`
          )
        );
        let added = 0;
        for (const name of op.names) {
          const cleanName = name.trim();
          const key = `${op.category.toLowerCase()}::${cleanName.toLowerCase()}`;
          if (!existingLower.has(key)) {
            nextData.skills.push({
              name: cleanName,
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
        if (op.template_name !== undefined) {
          Object.assign(nextConfig, applyTemplatePackToConfig(nextConfig, op.template_name));
        }
        if (op.template_styles !== undefined) {
          const mergedStyles = { ...(nextConfig.template_styles ?? {}) };
          for (const [tplId, ov] of Object.entries(op.template_styles)) {
            const prevOv = mergedStyles[tplId] ?? {};
            mergedStyles[tplId] = {
              resume: { ...(prevOv.resume ?? {}), ...(ov.resume ?? {}) },
              coverLetter: { ...(prevOv.coverLetter ?? {}), ...(ov.coverLetter ?? {}) },
            };
          }
          nextConfig.template_styles = mergedStyles;
        }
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
