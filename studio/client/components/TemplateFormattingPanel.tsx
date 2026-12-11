import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import type { ResumeConfig } from '@shared/schema';
import { getTemplatePack } from '@shared/templates';
import {
  hasCustomFormatting,
  resetTemplateFormatting,
  resolveTemplateFormatting,
  updateTemplateFormatting,
  type CoverLetterFormatting,
  type CoverLetterFormattingSectionKey,
  type FontWeight,
  type ResumeFormatting,
  type ResumeFormattingSectionKey,
} from '@shared/templateStyles';

interface TemplateFormattingPanelProps {
  config: ResumeConfig;
  onChange: (next: ResumeConfig) => void;
  activeDocMode?: 'resume' | 'cover-letter';
}

const FONT_WEIGHT_OPTIONS: { value: FontWeight; label: string }[] = [
  { value: 'regular', label: 'Regular' },
  { value: 'medium', label: 'Medium' },
  { value: 'semibold', label: 'Semibold' },
  { value: 'bold', label: 'Bold' },
];

function NumericControl({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: 'pt' | 'em' | 'in';
  onChange: (next: number) => void;
}) {
  const clamp = (raw: number) => {
    if (!Number.isFinite(raw)) return value;
    const clamped = Math.min(max, Math.max(min, raw));
    const precision = step < 0.05 ? 2 : step < 0.5 ? 2 : 1;
    return Number(clamped.toFixed(precision));
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-stone-700">{label}</span>
        <div className="flex items-center gap-1">
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              if (!Number.isNaN(parsed)) onChange(clamp(parsed));
            }}
            className="w-16 h-6 px-1.5 text-right text-[11px] font-mono rounded border border-stone-200 bg-stone-50 focus:bg-white focus:border-sky-500 outline-none"
          />
          <span className="text-[10px] font-mono text-stone-400 w-4">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(clamp(parseFloat(e.target.value)))}
        className="w-full h-1.5 accent-sky-700 cursor-pointer"
      />
    </div>
  );
}

function WeightControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: FontWeight;
  onChange: (next: FontWeight) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-medium text-stone-700">{label}</div>
      <div className="grid grid-cols-4 gap-1 rounded-lg bg-stone-100 p-0.5 border border-stone-200/70">
        {FONT_WEIGHT_OPTIONS.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`h-6 rounded-md text-[10px] font-medium transition-colors ${
                active
                  ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SectionAccordion({
  title,
  subtitle,
  customized,
  defaultOpen = false,
  onReset,
  children,
}: {
  title: string;
  subtitle: string;
  customized: boolean;
  defaultOpen?: boolean;
  onReset: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-lg border border-stone-200/90 overflow-hidden bg-stone-50/30">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }}
        className="px-3 py-2.5 flex items-center justify-between gap-2 bg-stone-50 hover:bg-stone-100/80 cursor-pointer select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-stone-500 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-stone-500 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-stone-900">{title}</span>
              {customized && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-sky-600 shrink-0"
                  title="Customized from template default"
                />
              )}
            </div>
            <div className="text-[11px] text-stone-500 truncate">{subtitle}</div>
          </div>
        </div>
        {customized && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReset();
            }}
            className="h-6 px-2 rounded border border-stone-200 bg-white hover:bg-stone-100 text-[10px] font-medium text-stone-600 inline-flex items-center gap-1 shrink-0"
            title={`Reset ${title} to template default`}
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reset
          </button>
        )}
      </div>
      {open && <div className="p-3 bg-white border-t border-stone-200/80 space-y-3">{children}</div>}
    </div>
  );
}

export function TemplateFormattingPanel({
  config,
  onChange,
  activeDocMode,
}: TemplateFormattingPanelProps) {
  const activePack = getTemplatePack(config.template_name);
  const resolved = resolveTemplateFormatting(config, activePack.id);
  const [docTab, setDocTab] = useState<'resume' | 'coverLetter'>(
    activeDocMode === 'cover-letter' ? 'coverLetter' : 'resume'
  );

  useEffect(() => {
    if (activeDocMode) {
      setDocTab(activeDocMode === 'cover-letter' ? 'coverLetter' : 'resume');
    }
  }, [activeDocMode]);

  const anyCustom = hasCustomFormatting(config, activePack.id);

  const updateResumeSection = <K extends ResumeFormattingSectionKey>(
    section: K,
    patch: Partial<ResumeFormatting[K]>
  ) => {
    onChange(
      updateTemplateFormatting(config, activePack.id, (cur) => ({
        ...cur,
        resume: {
          ...cur.resume,
          [section]: { ...cur.resume[section], ...patch },
        },
      }))
    );
  };

  const updateCoverLetterSection = <K extends CoverLetterFormattingSectionKey>(
    section: K,
    patch: Partial<CoverLetterFormatting[K]>
  ) => {
    onChange(
      updateTemplateFormatting(config, activePack.id, (cur) => ({
        ...cur,
        coverLetter: {
          ...cur.coverLetter,
          [section]: { ...cur.coverLetter[section], ...patch },
        },
      }))
    );
  };

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-stone-900">Typography &amp; Spacing</h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200/80">
              {activePack.name}
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Saved independently for {activePack.name}. Switching templates preserves your settings for each pack.
          </p>
        </div>
        {anyCustom && (
          <button
            type="button"
            onClick={() => onChange(resetTemplateFormatting(config, activePack.id))}
            className="h-7 px-2.5 rounded-md border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-medium text-stone-700 inline-flex items-center gap-1 shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Template
          </button>
        )}
      </div>

      {/* Resume / Cover Letter Sub-Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-0.5 border border-stone-200/80">
        <button
          type="button"
          onClick={() => setDocTab('resume')}
          className={`h-7 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
            docTab === 'resume'
              ? 'bg-white text-stone-900 shadow-2xs font-semibold'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Resume Layout
          {hasCustomFormatting(config, activePack.id, { doc: 'resume' }) && (
            <span className="w-1.5 h-1.5 rounded-full bg-sky-600" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setDocTab('coverLetter')}
          className={`h-7 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
            docTab === 'coverLetter'
              ? 'bg-white text-stone-900 shadow-2xs font-semibold'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Cover Letter Layout
          {hasCustomFormatting(config, activePack.id, { doc: 'coverLetter' }) && (
            <span className="w-1.5 h-1.5 rounded-full bg-sky-600" />
          )}
        </button>
      </div>

      {docTab === 'resume' ? (
        <div className="space-y-2.5">
          <SectionAccordion
            title="Page & Body"
            subtitle="Margins, base font size, line leading, paragraph gap"
            defaultOpen
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'resume',
              section: 'page',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, { doc: 'resume', section: 'page' })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Left / Right Margin"
                value={resolved.resume.page.marginX}
                min={0.3}
                max={1.2}
                step={0.02}
                unit="in"
                onChange={(v) => updateResumeSection('page', { marginX: v })}
              />
              <NumericControl
                label="Top Margin"
                value={resolved.resume.page.marginTop}
                min={0.25}
                max={1.2}
                step={0.02}
                unit="in"
                onChange={(v) => updateResumeSection('page', { marginTop: v })}
              />
              <NumericControl
                label="Bottom Margin"
                value={resolved.resume.page.marginBottom}
                min={0.25}
                max={1.2}
                step={0.02}
                unit="in"
                onChange={(v) => updateResumeSection('page', { marginBottom: v })}
              />
              <NumericControl
                label="Body Font Size"
                value={resolved.resume.page.bodyFontSize}
                min={7.5}
                max={13}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('page', { bodyFontSize: v })}
              />
              <NumericControl
                label="Line Leading"
                value={resolved.resume.page.lineLeading}
                min={0.3}
                max={1.3}
                step={0.02}
                unit="em"
                onChange={(v) => updateResumeSection('page', { lineLeading: v })}
              />
              <NumericControl
                label="Paragraph Spacing"
                value={resolved.resume.page.paragraphSpacing}
                min={0.25}
                max={1.5}
                step={0.05}
                unit="em"
                onChange={(v) => updateResumeSection('page', { paragraphSpacing: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Header & Title"
            subtitle="Name size/weight/tracking, headline, contact bar, space after"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'resume',
              section: 'header',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, { doc: 'resume', section: 'header' })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Name Font Size"
                value={resolved.resume.header.nameSize}
                min={14}
                max={32}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('header', { nameSize: v })}
              />
              <NumericControl
                label="Name Tracking"
                value={resolved.resume.header.nameTracking}
                min={-0.08}
                max={0.25}
                step={0.01}
                unit="em"
                onChange={(v) => updateResumeSection('header', { nameTracking: v })}
              />
            </div>
            <WeightControl
              label="Name Font Weight"
              value={resolved.resume.header.nameWeight}
              onChange={(v) => updateResumeSection('header', { nameWeight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <NumericControl
                label="Headline Font Size"
                value={resolved.resume.header.headlineSize}
                min={8}
                max={16}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('header', { headlineSize: v })}
              />
              <NumericControl
                label="Headline Tracking"
                value={resolved.resume.header.headlineTracking}
                min={-0.06}
                max={0.2}
                step={0.01}
                unit="em"
                onChange={(v) => updateResumeSection('header', { headlineTracking: v })}
              />
            </div>
            <WeightControl
              label="Headline Font Weight"
              value={resolved.resume.header.headlineWeight}
              onChange={(v) => updateResumeSection('header', { headlineWeight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <NumericControl
                label="Contact Size"
                value={resolved.resume.header.contactSize}
                min={7}
                max={12}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('header', { contactSize: v })}
              />
              <NumericControl
                label="Header Stack Gap"
                value={resolved.resume.header.itemSpacing}
                min={1}
                max={14}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('header', { itemSpacing: v })}
              />
              <NumericControl
                label="Space After"
                value={resolved.resume.header.spaceAfter}
                min={0}
                max={28}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('header', { spaceAfter: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Section Titles"
            subtitle="Font size, weight, letter tracking, before/after gaps, divider rule"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'resume',
              section: 'sectionTitle',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, {
                  doc: 'resume',
                  section: 'sectionTitle',
                })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Font Size"
                value={resolved.resume.sectionTitle.fontSize}
                min={7.5}
                max={16}
                step={0.2}
                unit="pt"
                onChange={(v) => updateResumeSection('sectionTitle', { fontSize: v })}
              />
              <NumericControl
                label="Letter Tracking"
                value={resolved.resume.sectionTitle.tracking}
                min={-0.04}
                max={0.25}
                step={0.01}
                unit="em"
                onChange={(v) => updateResumeSection('sectionTitle', { tracking: v })}
              />
            </div>
            <WeightControl
              label="Font Weight"
              value={resolved.resume.sectionTitle.weight}
              onChange={(v) => updateResumeSection('sectionTitle', { weight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <NumericControl
                label="Space Before"
                value={resolved.resume.sectionTitle.spaceBefore}
                min={4}
                max={28}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('sectionTitle', { spaceBefore: v })}
              />
              <NumericControl
                label="Space After"
                value={resolved.resume.sectionTitle.spaceAfter}
                min={2}
                max={20}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('sectionTitle', { spaceAfter: v })}
              />
              <NumericControl
                label="Rule Gap"
                value={resolved.resume.sectionTitle.ruleSpacing}
                min={1}
                max={10}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('sectionTitle', { ruleSpacing: v })}
              />
              <NumericControl
                label="Rule Thickness"
                value={resolved.resume.sectionTitle.ruleThickness}
                min={0}
                max={2}
                step={0.05}
                unit="pt"
                onChange={(v) => updateResumeSection('sectionTitle', { ruleThickness: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Companies & Roles"
            subtitle="Company/role typography, metadata size, vertical spacing"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'resume',
              section: 'entry',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, { doc: 'resume', section: 'entry' })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Company Font Size"
                value={resolved.resume.entry.companySize}
                min={8.5}
                max={16}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('entry', { companySize: v })}
              />
              <NumericControl
                label="Role / Project Size"
                value={resolved.resume.entry.roleSize}
                min={8}
                max={14}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('entry', { roleSize: v })}
              />
            </div>
            <WeightControl
              label="Company Font Weight"
              value={resolved.resume.entry.companyWeight}
              onChange={(v) => updateResumeSection('entry', { companyWeight: v })}
            />
            <WeightControl
              label="Role Font Weight"
              value={resolved.resume.entry.roleWeight}
              onChange={(v) => updateResumeSection('entry', { roleWeight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <NumericControl
                label="Dates & Meta Size"
                value={resolved.resume.entry.metaSize}
                min={7}
                max={12}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('entry', { metaSize: v })}
              />
              <NumericControl
                label="Between Companies"
                value={resolved.resume.entry.companySpacing}
                min={4}
                max={28}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('entry', { companySpacing: v })}
              />
              <NumericControl
                label="Between Stacked Roles"
                value={resolved.resume.entry.roleSpacing}
                min={2}
                max={22}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('entry', { roleSpacing: v })}
              />
              <NumericControl
                label="Overview → Role Gap"
                value={resolved.resume.entry.overviewSpacing}
                min={1}
                max={16}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('entry', { overviewSpacing: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Projects"
            subtitle="Project title, description font & spacing, gap between projects"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'resume',
              section: 'projects',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, { doc: 'resume', section: 'projects' })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Title Font Size"
                value={resolved.resume.projects.titleSize}
                min={8}
                max={15}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('projects', { titleSize: v })}
              />
              <NumericControl
                label="Tech & Links Size"
                value={resolved.resume.projects.metaSize}
                min={7}
                max={12}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('projects', { metaSize: v })}
              />
            </div>
            <WeightControl
              label="Title Font Weight"
              value={resolved.resume.projects.titleWeight}
              onChange={(v) => updateResumeSection('projects', { titleWeight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <NumericControl
                label="Description Size"
                value={resolved.resume.projects.descriptionSize}
                min={7}
                max={12}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('projects', { descriptionSize: v })}
              />
              <NumericControl
                label="Description Leading"
                value={resolved.resume.projects.descriptionLeading}
                min={0.3}
                max={1.3}
                step={0.02}
                unit="em"
                onChange={(v) => updateResumeSection('projects', { descriptionLeading: v })}
              />
              <NumericControl
                label="Description Space Before"
                value={resolved.resume.projects.descriptionSpaceBefore}
                min={0}
                max={16}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('projects', { descriptionSpaceBefore: v })}
              />
              <NumericControl
                label="Description Space After"
                value={resolved.resume.projects.descriptionSpaceAfter}
                min={0}
                max={16}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('projects', { descriptionSpaceAfter: v })}
              />
              <NumericControl
                label="Between Projects"
                value={resolved.resume.projects.projectSpacing}
                min={4}
                max={28}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('projects', { projectSpacing: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Bullet Lists & Items"
            subtitle="Font size, leading, tracking, before/after gaps, item spacing, indent"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'resume',
              section: 'list',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, { doc: 'resume', section: 'list' })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Item Font Size"
                value={resolved.resume.list.fontSize}
                min={7.5}
                max={13}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('list', { fontSize: v })}
              />
              <NumericControl
                label="Line Leading"
                value={resolved.resume.list.leading}
                min={0.3}
                max={1.3}
                step={0.02}
                unit="em"
                onChange={(v) => updateResumeSection('list', { leading: v })}
              />
            </div>
            <WeightControl
              label="Item Font Weight"
              value={resolved.resume.list.weight}
              onChange={(v) => updateResumeSection('list', { weight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <NumericControl
                label="Letter Tracking"
                value={resolved.resume.list.tracking}
                min={-0.04}
                max={0.15}
                step={0.01}
                unit="em"
                onChange={(v) => updateResumeSection('list', { tracking: v })}
              />
              <NumericControl
                label="Between Items"
                value={resolved.resume.list.itemSpacing}
                min={0}
                max={16}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('list', { itemSpacing: v })}
              />
              <NumericControl
                label="Space Before List"
                value={resolved.resume.list.spaceBefore}
                min={0}
                max={16}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('list', { spaceBefore: v })}
              />
              <NumericControl
                label="Space After List"
                value={resolved.resume.list.spaceAfter}
                min={0}
                max={16}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('list', { spaceAfter: v })}
              />
              <NumericControl
                label="List Indent"
                value={resolved.resume.list.indent}
                min={0}
                max={3}
                step={0.05}
                unit="em"
                onChange={(v) => updateResumeSection('list', { indent: v })}
              />
              <NumericControl
                label="Marker Gap"
                value={resolved.resume.list.markerGap}
                min={0.5}
                max={2}
                step={0.05}
                unit="em"
                onChange={(v) => updateResumeSection('list', { markerGap: v })}
              />
              <NumericControl
                label="Bullet Dot Size"
                value={resolved.resume.list.markerSize}
                min={4}
                max={12}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('list', { markerSize: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Skills"
            subtitle="Font size, category label weight, row spacing"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'resume',
              section: 'skills',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, { doc: 'resume', section: 'skills' })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Font Size"
                value={resolved.resume.skills.fontSize}
                min={7.5}
                max={13}
                step={0.1}
                unit="pt"
                onChange={(v) => updateResumeSection('skills', { fontSize: v })}
              />
              <NumericControl
                label="Row Spacing"
                value={resolved.resume.skills.rowSpacing}
                min={1}
                max={14}
                step={0.5}
                unit="pt"
                onChange={(v) => updateResumeSection('skills', { rowSpacing: v })}
              />
            </div>
            <WeightControl
              label="Category Label Weight"
              value={resolved.resume.skills.labelWeight}
              onChange={(v) => updateResumeSection('skills', { labelWeight: v })}
            />
          </SectionAccordion>
        </div>
      ) : (
        <div className="space-y-2.5">
          <SectionAccordion
            title="Page Margins"
            subtitle="Outer horizontal, top, and bottom margins"
            defaultOpen
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'coverLetter',
              section: 'page',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, {
                  doc: 'coverLetter',
                  section: 'page',
                })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <NumericControl
                label="Left / Right"
                value={resolved.coverLetter.page.marginX}
                min={0.35}
                max={1.25}
                step={0.02}
                unit="in"
                onChange={(v) => updateCoverLetterSection('page', { marginX: v })}
              />
              <NumericControl
                label="Top"
                value={resolved.coverLetter.page.marginTop}
                min={0.3}
                max={1.25}
                step={0.02}
                unit="in"
                onChange={(v) => updateCoverLetterSection('page', { marginTop: v })}
              />
              <NumericControl
                label="Bottom"
                value={resolved.coverLetter.page.marginBottom}
                min={0.3}
                max={1.25}
                step={0.02}
                unit="in"
                onChange={(v) => updateCoverLetterSection('page', { marginBottom: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Header & Title"
            subtitle="Name size/weight/tracking, headline, contact bar, space after"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'coverLetter',
              section: 'header',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, {
                  doc: 'coverLetter',
                  section: 'header',
                })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Name Font Size"
                value={resolved.coverLetter.header.nameSize}
                min={14}
                max={32}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('header', { nameSize: v })}
              />
              <NumericControl
                label="Name Tracking"
                value={resolved.coverLetter.header.nameTracking}
                min={-0.08}
                max={0.25}
                step={0.01}
                unit="em"
                onChange={(v) => updateCoverLetterSection('header', { nameTracking: v })}
              />
            </div>
            <WeightControl
              label="Name Font Weight"
              value={resolved.coverLetter.header.nameWeight}
              onChange={(v) => updateCoverLetterSection('header', { nameWeight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <NumericControl
                label="Headline Size"
                value={resolved.coverLetter.header.headlineSize}
                min={8}
                max={16}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('header', { headlineSize: v })}
              />
              <NumericControl
                label="Contact Size"
                value={resolved.coverLetter.header.contactSize}
                min={7}
                max={12}
                step={0.1}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('header', { contactSize: v })}
              />
              <NumericControl
                label="Header Stack Gap"
                value={resolved.coverLetter.header.itemSpacing}
                min={1}
                max={14}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('header', { itemSpacing: v })}
              />
              <NumericControl
                label="Space After"
                value={resolved.coverLetter.header.spaceAfter}
                min={4}
                max={36}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('header', { spaceAfter: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Body Paragraphs"
            subtitle="Font size, weight, line leading, tracking, paragraph spacing"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'coverLetter',
              section: 'body',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, {
                  doc: 'coverLetter',
                  section: 'body',
                })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Font Size"
                value={resolved.coverLetter.body.fontSize}
                min={8}
                max={14}
                step={0.1}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('body', { fontSize: v })}
              />
              <NumericControl
                label="Line Leading"
                value={resolved.coverLetter.body.leading}
                min={0.35}
                max={1.4}
                step={0.02}
                unit="em"
                onChange={(v) => updateCoverLetterSection('body', { leading: v })}
              />
            </div>
            <WeightControl
              label="Body Font Weight"
              value={resolved.coverLetter.body.weight}
              onChange={(v) => updateCoverLetterSection('body', { weight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <NumericControl
                label="Letter Tracking"
                value={resolved.coverLetter.body.tracking}
                min={-0.04}
                max={0.15}
                step={0.01}
                unit="em"
                onChange={(v) => updateCoverLetterSection('body', { tracking: v })}
              />
              <NumericControl
                label="Paragraph Spacing"
                value={resolved.coverLetter.body.paragraphSpacing}
                min={4}
                max={24}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('body', { paragraphSpacing: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Subheadings"
            subtitle="Section heading size, weight, tracking, space before & after"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'coverLetter',
              section: 'heading',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, {
                  doc: 'coverLetter',
                  section: 'heading',
                })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Font Size"
                value={resolved.coverLetter.heading.fontSize}
                min={8.5}
                max={16}
                step={0.1}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('heading', { fontSize: v })}
              />
              <NumericControl
                label="Letter Tracking"
                value={resolved.coverLetter.heading.tracking}
                min={-0.04}
                max={0.2}
                step={0.01}
                unit="em"
                onChange={(v) => updateCoverLetterSection('heading', { tracking: v })}
              />
            </div>
            <WeightControl
              label="Heading Font Weight"
              value={resolved.coverLetter.heading.weight}
              onChange={(v) => updateCoverLetterSection('heading', { weight: v })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <NumericControl
                label="Space Before"
                value={resolved.coverLetter.heading.spaceBefore}
                min={4}
                max={28}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('heading', { spaceBefore: v })}
              />
              <NumericControl
                label="Space After"
                value={resolved.coverLetter.heading.spaceAfter}
                min={2}
                max={20}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('heading', { spaceAfter: v })}
              />
            </div>
          </SectionAccordion>

          <SectionAccordion
            title="Lists & List Items"
            subtitle="Font size, leading, before/after gaps, item spacing, indent"
            customized={hasCustomFormatting(config, activePack.id, {
              doc: 'coverLetter',
              section: 'list',
            })}
            onReset={() =>
              onChange(
                resetTemplateFormatting(config, activePack.id, {
                  doc: 'coverLetter',
                  section: 'list',
                })
              )
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericControl
                label="Item Font Size"
                value={resolved.coverLetter.list.fontSize}
                min={8}
                max={14}
                step={0.1}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('list', { fontSize: v })}
              />
              <NumericControl
                label="Line Leading"
                value={resolved.coverLetter.list.leading}
                min={0.35}
                max={1.4}
                step={0.02}
                unit="em"
                onChange={(v) => updateCoverLetterSection('list', { leading: v })}
              />
              <NumericControl
                label="Space Before List"
                value={resolved.coverLetter.list.spaceBefore}
                min={0}
                max={20}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('list', { spaceBefore: v })}
              />
              <NumericControl
                label="Space After List"
                value={resolved.coverLetter.list.spaceAfter}
                min={0}
                max={20}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('list', { spaceAfter: v })}
              />
              <NumericControl
                label="Between Items"
                value={resolved.coverLetter.list.itemSpacing}
                min={1}
                max={18}
                step={0.5}
                unit="pt"
                onChange={(v) => updateCoverLetterSection('list', { itemSpacing: v })}
              />
              <NumericControl
                label="List Indent"
                value={resolved.coverLetter.list.indent}
                min={0}
                max={3}
                step={0.05}
                unit="em"
                onChange={(v) => updateCoverLetterSection('list', { indent: v })}
              />
              <NumericControl
                label="Marker Gap"
                value={resolved.coverLetter.list.markerGap}
                min={0.2}
                max={1.5}
                step={0.05}
                unit="em"
                onChange={(v) => updateCoverLetterSection('list', { markerGap: v })}
              />
            </div>
          </SectionAccordion>
        </div>
      )}
    </div>
  );
}
