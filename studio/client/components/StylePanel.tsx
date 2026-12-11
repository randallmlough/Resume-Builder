import { Check, Loader2, Lock } from 'lucide-react';
import type { ResumeConfig } from '@shared/schema';
import { normalizeHex } from '@shared/schema';
import {
  applyTemplatePackToConfig,
  getTemplatePack,
  TEMPLATE_PACKS,
  type TemplatePackId,
} from '@shared/templates';
import { TemplateFormattingPanel } from './TemplateFormattingPanel';

interface StylePanelProps {
  config: ResumeConfig;
  onChange: (next: ResumeConfig) => void;
  activeDocMode?: 'resume' | 'cover-letter';
  isMaster?: boolean;
  templateLocked?: boolean;
  templateLockedReason?: string;
  unsubmittedJobCount?: number;
  submittedJobCount?: number;
  applyingDefaultTemplate?: boolean;
  onApplyDefaultToUnsubmitted?: () => Promise<void> | void;
}

const ACCENT_PRESETS = [
  { name: 'Cobalt (Classic)', hex: '1f79c7' },
  { name: 'ATS Navy', hex: '1e3a5f' },
  { name: 'Slate', hex: '334155' },
  { name: 'Forest', hex: '1f6f54' },
  { name: 'Burgundy', hex: '8c2d3b' },
  { name: 'Charcoal', hex: '18181b' },
];

function TemplateWireframe({ id }: { id: TemplatePackId }) {
  if (id === 'ats-modern') {
    return (
      <div className="w-full h-24 rounded-md border border-stone-200 bg-white p-2.5 flex flex-col justify-between overflow-hidden">
        <div className="space-y-1">
          <div className="h-2 w-16 rounded-xs bg-stone-800" />
          <div className="h-1 w-24 rounded-xs bg-[#1e3a5f]/70" />
          <div className="h-0.5 w-28 rounded-xs bg-stone-300" />
        </div>
        <div className="space-y-1">
          <div className="h-1 w-10 rounded-xs bg-[#1e3a5f]" />
          <div className="h-px w-full bg-stone-200" />
          <div className="flex items-center justify-between">
            <div className="h-1.5 w-16 rounded-xs bg-stone-800" />
            <div className="h-1 w-8 rounded-xs bg-stone-300" />
          </div>
          <div className="h-1 w-12 rounded-xs bg-[#1e3a5f]/80" />
          <div className="h-0.5 w-full rounded-xs bg-stone-200" />
          <div className="h-0.5 w-5/6 rounded-xs bg-stone-200" />
        </div>
        <div className="space-y-0.5">
          <div className="h-1 w-8 rounded-xs bg-[#1e3a5f]" />
          <div className="h-px w-full bg-stone-200" />
          <div className="h-0.5 w-4/5 rounded-xs bg-stone-300" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-24 rounded-md border border-stone-200 bg-white p-2.5 flex flex-col justify-between overflow-hidden">
      <div className="flex flex-col items-center gap-1">
        <div className="h-2 w-20 rounded-xs bg-[#1f79c7]" />
        <div className="h-0.5 w-24 rounded-xs bg-stone-300" />
      </div>
      <div className="space-y-1">
        <div className="h-1 w-12 rounded-xs bg-stone-800" />
        <div className="h-px w-full bg-stone-700" />
        <div className="flex items-center justify-between">
          <div className="h-1.5 w-16 rounded-xs bg-[#1f79c7]/80" />
          <div className="h-1 w-8 rounded-xs bg-stone-300" />
        </div>
        <div className="h-0.5 w-full rounded-xs bg-stone-200" />
        <div className="h-0.5 w-5/6 rounded-xs bg-stone-200" />
      </div>
      <div className="space-y-0.5">
        <div className="h-1 w-10 rounded-xs bg-stone-800" />
        <div className="h-px w-full bg-stone-700" />
        <div className="flex justify-between gap-2">
          <div className="h-0.5 w-10 rounded-xs bg-stone-400" />
          <div className="h-0.5 w-14 rounded-xs bg-stone-300" />
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-2.5 cursor-pointer select-none">
      <div>
        <div className="text-sm font-medium text-stone-800">{label}</div>
        {description && <div className="text-xs text-stone-500">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onToggle(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-sky-700' : 'bg-stone-300'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
            checked ? 'translate-x-4.5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </label>
  );
}

export function StylePanel({
  config,
  onChange,
  activeDocMode,
  isMaster = false,
  templateLocked = false,
  templateLockedReason,
  unsubmittedJobCount = 0,
  submittedJobCount = 0,
  applyingDefaultTemplate = false,
  onApplyDefaultToUnsubmitted,
}: StylePanelProps) {
  const activePack = getTemplatePack(config.template_name);
  const accentHex = `#${normalizeHex(config.accent_color)}`;
  const mutedHex = `#${normalizeHex(config.muted_color)}`;

  const handleSelectTemplate = (packId: TemplatePackId) => {
    if (templateLocked) return;
    onChange(applyTemplatePackToConfig(config, packId));
  };

  return (
    <div className="p-5 space-y-6 overflow-y-auto h-full">
      {/* Template Pack Switcher (Resume + Cover Letter) */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">
              {isMaster ? 'Active Default Template' : 'Resume & Cover Letter Template'}
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              {isMaster
                ? 'Switches both Resume and Cover Letter together. Newly created job applications inherit this default.'
                : 'Switches both the Resume and matching Cover Letter layout for this role.'}
            </p>
          </div>
          {templateLocked && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
              <Lock className="w-3 h-3" />
              Submitted
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TEMPLATE_PACKS.map((pack) => {
            const selected = activePack.id === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                disabled={templateLocked}
                onClick={() => handleSelectTemplate(pack.id)}
                className={`text-left rounded-xl border p-3 transition-all space-y-2.5 ${
                  selected
                    ? 'border-sky-600 bg-sky-50/50 ring-1 ring-sky-600/30'
                    : 'border-stone-200 bg-stone-50/40 hover:border-stone-300 hover:bg-white'
                } ${templateLocked ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <TemplateWireframe id={pack.id} />
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900">{pack.name}</span>
                    {selected && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-sky-700 text-white">
                        <Check className="w-2.5 h-2.5" />
                        {isMaster ? 'Default' : 'Active'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-sky-800">{pack.tagline}</div>
                  <p className="text-[11px] text-stone-500 leading-relaxed">{pack.description}</p>
                </div>
              </button>
            );
          })}
        </div>

        {templateLocked && templateLockedReason && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
            <Lock className="w-3.5 h-3.5 shrink-0 text-amber-700" />
            <span>{templateLockedReason}</span>
          </div>
        )}

        {isMaster && onApplyDefaultToUnsubmitted && (
          <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] text-stone-500">
              {submittedJobCount > 0
                ? `${submittedJobCount} submitted application${submittedJobCount === 1 ? '' : 's'} remain locked.`
                : 'Applies only to unsubmitted roles (Saved & Tailoring).'}
            </div>
            <button
              type="button"
              disabled={unsubmittedJobCount === 0 || applyingDefaultTemplate}
              onClick={() => void onApplyDefaultToUnsubmitted()}
              className="h-8 px-3 rounded-lg bg-stone-900 hover:bg-stone-800 disabled:bg-stone-200 disabled:text-stone-400 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              {applyingDefaultTemplate && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Apply default to {unsubmittedJobCount} unsubmitted job
              {unsubmittedJobCount === 1 ? '' : 's'}
            </button>
          </div>
        )}
      </div>

      {/* Colors */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-stone-900">Colors &amp; Typography</h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Rendering with bundled <span className="font-medium text-stone-700">{activePack.fontSummary}</span> fonts.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-stone-600">Accent Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={accentHex}
                onChange={(e) =>
                  onChange({ ...config, accent_color: e.target.value.replace(/^#/, '') })
                }
                className="w-9 h-9 rounded-md border border-stone-200 cursor-pointer bg-white p-0.5"
              />
              <input
                type="text"
                value={config.accent_color}
                onChange={(e) =>
                  onChange({ ...config, accent_color: e.target.value.replace(/^#/, '') })
                }
                maxLength={6}
                className="w-full h-9 px-2.5 text-sm font-mono rounded-md border border-stone-200 bg-stone-50 focus:bg-white focus:border-sky-500 outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-stone-600">Muted Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={mutedHex}
                onChange={(e) =>
                  onChange({ ...config, muted_color: e.target.value.replace(/^#/, '') })
                }
                className="w-9 h-9 rounded-md border border-stone-200 cursor-pointer bg-white p-0.5"
              />
              <input
                type="text"
                value={config.muted_color}
                onChange={(e) =>
                  onChange({ ...config, muted_color: e.target.value.replace(/^#/, '') })
                }
                maxLength={6}
                className="w-full h-9 px-2.5 text-sm font-mono rounded-md border border-stone-200 bg-stone-50 focus:bg-white focus:border-sky-500 outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {ACCENT_PRESETS.map((preset) => (
            <button
              key={preset.hex}
              type="button"
              onClick={() => onChange({ ...config, accent_color: preset.hex })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                config.accent_color.toLowerCase() === preset.hex
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/15"
                style={{ backgroundColor: `#${preset.hex}` }}
              />
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Per-Template Typography & Spacing */}
      <TemplateFormattingPanel config={config} onChange={onChange} activeDocMode={activeDocMode} />

      {/* Section Visibility */}
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-stone-900 mb-1">Visible Sections</h3>
        <div className="divide-y divide-stone-100">
          <ToggleRow
            label="Overview / Summary"
            checked={!config.summary.hide}
            onToggle={(v) => onChange({ ...config, summary: { hide: !v } })}
          />
          <ToggleRow
            label="Experience"
            checked={!config.experience.hide}
            onToggle={(v) =>
              onChange({ ...config, experience: { ...config.experience, hide: !v } })
            }
          />
          <ToggleRow
            label="Projects"
            checked={!config.projects.hide}
            onToggle={(v) => onChange({ ...config, projects: { hide: !v } })}
          />
          <ToggleRow
            label="Technical Skills"
            checked={!config.skills.hide}
            onToggle={(v) => onChange({ ...config, skills: { hide: !v } })}
          />
          <ToggleRow
            label="Education"
            checked={!config.education.hide}
            onToggle={(v) => onChange({ ...config, education: { hide: !v } })}
          />
          <ToggleRow
            label="Page Marker Footer (Pages 2+)"
            description="Displays “Name | Page” centered at the bottom of pages 2+"
            checked={!config.page_marker.hide}
            onToggle={(v) => onChange({ ...config, page_marker: { hide: !v } })}
          />
        </div>
      </div>

      {/* Experience Field Toggles */}
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-stone-900 mb-1">Experience Details</h3>
        <div className="divide-y divide-stone-100">
          <ToggleRow
            label="Company Overview"
            description="Short muted tagline beneath the company name"
            checked={!config.experience.hide_overview}
            onToggle={(v) =>
              onChange({ ...config, experience: { ...config.experience, hide_overview: !v } })
            }
          />
          <ToggleRow
            label="Company Location"
            description="Displays location next to company name (e.g., Remote)"
            checked={!config.experience.hide_location}
            onToggle={(v) =>
              onChange({ ...config, experience: { ...config.experience, hide_location: !v } })
            }
          />
          <ToggleRow
            label="Company-Level Dates"
            description="Shows overall company tenure on the right of the company row"
            checked={!config.experience.hide_date}
            onToggle={(v) =>
              onChange({ ...config, experience: { ...config.experience, hide_date: !v } })
            }
          />
          <ToggleRow
            label="Technologies Footnote"
            description="Shows italicized technologies list beneath each company"
            checked={!config.experience.hide_technologies}
            onToggle={(v) =>
              onChange({
                ...config,
                experience: { ...config.experience, hide_technologies: !v },
              })
            }
          />
        </div>
      </div>
    </div>
  );
}
