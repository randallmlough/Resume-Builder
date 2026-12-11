import type { ResumeConfig, ResumeData } from './schema.js';
import { getTemplatePack } from './templates.js';
import { resolveTemplateFormatting } from './templateStyles.js';

export interface ResumeDiffItem {
  area: string;
  detail: string;
}

/**
 * Computes human-readable differences between a role-tailored resume and the Master resume.
 */
export function computeResumeDiffs(
  masterData: ResumeData,
  masterConfig: ResumeConfig,
  roleData: ResumeData,
  roleConfig: ResumeConfig
): ResumeDiffItem[] {
  const diffs: ResumeDiffItem[] = [];

  if ((roleData.headline ?? '').trim() !== (masterData.headline ?? '').trim()) {
    diffs.push({ area: 'Headline', detail: 'Customized target headline for this role' });
  }

  if (roleData.summary.trim() !== masterData.summary.trim()) {
    diffs.push({ area: 'Summary', detail: 'Customized overview paragraph for this role' });
  }

  // Contact field changes
  const contactFields = ['email', 'phone', 'location', 'linkedin', 'github', 'website'] as const;
  const changedContact = contactFields.filter(
    (f) => (roleData.contact[f] ?? '').trim() !== (masterData.contact[f] ?? '').trim()
  );
  if (changedContact.length > 0) {
    diffs.push({
      area: 'Contact',
      detail: `Customized ${changedContact.join(', ')}`,
    });
  }

  const rolePack = getTemplatePack(roleConfig.template_name);
  const masterPack = getTemplatePack(masterConfig.template_name);
  if (rolePack.id !== masterPack.id) {
    diffs.push({
      area: 'Template',
      detail: `${rolePack.name} (Master: ${masterPack.name})`,
    });
  } else {
    const roleFmt = resolveTemplateFormatting(roleConfig, rolePack.id);
    const masterFmt = resolveTemplateFormatting(masterConfig, rolePack.id);
    if (JSON.stringify(roleFmt) !== JSON.stringify(masterFmt)) {
      diffs.push({
        area: 'Formatting',
        detail: 'Customized typography & spacing',
      });
    }
  }

  if (
    roleConfig.accent_color.toLowerCase() !== masterConfig.accent_color.toLowerCase() ||
    roleConfig.muted_color.toLowerCase() !== masterConfig.muted_color.toLowerCase()
  ) {
    diffs.push({
      area: 'Colors',
      detail: `Accent #${roleConfig.accent_color} (Master: #${masterConfig.accent_color})`,
    });
  }

  // Layout/visibility config changes
  const configToggleChecks: [string, boolean, boolean][] = [
    ['summary section', Boolean(roleConfig.summary.hide), Boolean(masterConfig.summary.hide)],
    ['experience section', Boolean(roleConfig.experience.hide), Boolean(masterConfig.experience.hide)],
    ['projects section', Boolean(roleConfig.projects.hide), Boolean(masterConfig.projects.hide)],
    ['skills section', Boolean(roleConfig.skills.hide), Boolean(masterConfig.skills.hide)],
    ['education section', Boolean(roleConfig.education.hide), Boolean(masterConfig.education.hide)],
    ['page marker', Boolean(roleConfig.page_marker.hide), Boolean(masterConfig.page_marker.hide)],
    [
      'experience overview',
      Boolean(roleConfig.experience.hide_overview),
      Boolean(masterConfig.experience.hide_overview),
    ],
    [
      'experience location',
      Boolean(roleConfig.experience.hide_location),
      Boolean(masterConfig.experience.hide_location),
    ],
    [
      'experience dates',
      Boolean(roleConfig.experience.hide_date),
      Boolean(masterConfig.experience.hide_date),
    ],
    [
      'experience technologies',
      Boolean(roleConfig.experience.hide_technologies),
      Boolean(masterConfig.experience.hide_technologies),
    ],
  ];
  const changedLayout = configToggleChecks
    .filter(([, roleVal, masterVal]) => roleVal !== masterVal)
    .map(([label, roleVal]) => `${roleVal ? 'hid' : 'showed'} ${label}`);
  if (changedLayout.length > 0) {
    diffs.push({
      area: 'Layout',
      detail: changedLayout.join(', '),
    });
  }

  // Experience order, visibility & content changes
  const masterExpOrder = masterData.experience.map((j) => j.company);
  const roleExpOrder = roleData.experience.map((j) => j.company);
  if (
    masterExpOrder.length === roleExpOrder.length &&
    masterExpOrder.some((name, idx) => roleExpOrder[idx] !== name) &&
    [...masterExpOrder].sort().join('\0') === [...roleExpOrder].sort().join('\0')
  ) {
    diffs.push({ area: 'Experience', detail: 'Reordered experience entries' });
  }
  const masterJobs = new Map(masterData.experience.map((j) => [j.company, j]));
  for (const job of roleData.experience) {
    const base = masterJobs.get(job.company);
    if (!base) {
      diffs.push({ area: 'Experience', detail: `Added ${job.company}` });
      continue;
    }
    if (Boolean(job.hide) !== Boolean(base.hide)) {
      diffs.push({
        area: 'Experience',
        detail: `${job.hide ? 'Hidden' : 'Shown'}: ${job.company}`,
      });
    } else if (JSON.stringify(job.positions) !== JSON.stringify(base.positions)) {
      diffs.push({ area: 'Experience', detail: `Edited bullets/roles at ${job.company}` });
    }
  }

  // Project order, visibility & content changes
  const masterProjOrder = masterData.projects.map((p) => p.name);
  const roleProjOrder = roleData.projects.map((p) => p.name);
  if (
    masterProjOrder.length === roleProjOrder.length &&
    masterProjOrder.some((name, idx) => roleProjOrder[idx] !== name) &&
    [...masterProjOrder].sort().join('\0') === [...roleProjOrder].sort().join('\0')
  ) {
    diffs.push({ area: 'Projects', detail: 'Reordered project entries' });
  }
  const masterProjects = new Map(masterData.projects.map((p) => [p.name, p]));
  for (const proj of roleData.projects) {
    const base = masterProjects.get(proj.name);
    if (!base) {
      diffs.push({ area: 'Projects', detail: `Added project ${proj.name}` });
      continue;
    }
    if (Boolean(proj.hide) !== Boolean(base.hide)) {
      diffs.push({
        area: 'Projects',
        detail: `${proj.hide ? 'Hidden' : 'Shown'}: ${proj.name}`,
      });
    } else if (JSON.stringify(proj.items) !== JSON.stringify(base.items)) {
      diffs.push({ area: 'Projects', detail: `Edited highlights for ${proj.name}` });
    }
  }

  // Education visibility changes
  const masterEdu = new Map(masterData.education.map((e) => [e.institution, e]));
  for (const edu of roleData.education) {
    const base = masterEdu.get(edu.institution);
    if (base && Boolean(edu.hide) !== Boolean(base.hide)) {
      diffs.push({
        area: 'Education',
        detail: `${edu.hide ? 'Hidden' : 'Shown'}: ${edu.institution}`,
      });
    }
  }

  // Skills diff
  if (JSON.stringify(roleData.skills) !== JSON.stringify(masterData.skills)) {
    diffs.push({
      area: 'Skills',
      detail: `${roleData.skills.length} skills (Master: ${masterData.skills.length})`,
    });
  }

  return diffs;
}

/**
 * Pulls latest content from Master Resume into a role's tailored resume while preserving
 * the role's custom summary (if customized) and per-company/project/education hide overrides.
 */
export function pullUpdatesFromMaster(
  masterData: ResumeData,
  roleData: ResumeData,
  preserveCustomSummary = true
): ResumeData {
  const jobHideByCompany = new Map(roleData.experience.map((j) => [j.company, Boolean(j.hide)]));
  const projectHideByName = new Map(roleData.projects.map((p) => [p.name, Boolean(p.hide)]));
  const eduHideByInst = new Map(roleData.education.map((e) => [e.institution, Boolean(e.hide)]));

  const headline =
    preserveCustomSummary && (roleData.headline ?? '').trim() !== ''
      ? roleData.headline
      : masterData.headline;

  const summary =
    preserveCustomSummary && roleData.summary.trim() !== ''
      ? roleData.summary
      : masterData.summary;

  return {
    ...masterData,
    headline,
    summary,
    experience: masterData.experience.map((job) => ({
      ...job,
      hide: jobHideByCompany.has(job.company) ? jobHideByCompany.get(job.company)! : job.hide,
    })),
    projects: masterData.projects.map((proj) => ({
      ...proj,
      hide: projectHideByName.has(proj.name) ? projectHideByName.get(proj.name)! : proj.hide,
    })),
    education: masterData.education.map((edu) => ({
      ...edu,
      hide: eduHideByInst.has(edu.institution) ? eduHideByInst.get(edu.institution)! : edu.hide,
    })),
  };
}
