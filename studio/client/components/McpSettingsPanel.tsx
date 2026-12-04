import { useState } from 'react';
import { Bot, Check, Copy, Radio, ShieldCheck, Terminal, Wifi, WifiOff } from 'lucide-react';

interface McpSettingsPanelProps {
  sseConnected: boolean;
  lastAgentSyncAt: string | null;
}

const TOOL_GROUPS: {
  title: string;
  items: { name: string; desc: string }[];
}[] = [
  {
    title: 'Read & Context',
    items: [
      {
        name: 'get_pipeline_overview',
        desc: 'List all companies, job postings, stages, and master profile summary.',
      },
      {
        name: 'get_master_profile',
        desc: 'Read the full Master Resume, global cover letter templates, and recommendation library.',
      },
      {
        name: 'get_job_context',
        desc: 'Load everything for one role: posting, company, resume, cover letter, linked contacts, attachments, and snapshots.',
      },
      {
        name: 'get_resume',
        desc: 'Read any resume by ID (or omit for Master), with item indexes for surgical patching.',
      },
    ],
  },
  {
    title: 'Companies & Job Postings',
    items: [
      { name: 'create_company', desc: 'Create a new company entry (or return existing by name).' },
      { name: 'update_company', desc: 'Update company website, headquarters, or notes.' },
      {
        name: 'create_job_posting',
        desc: 'Create a role under a company, forking Master Resume, cover letter template, and default attachments.',
      },
      {
        name: 'update_job_posting',
        desc: 'Update stage (saved -> tailoring -> applied -> interviewing -> offer), URL, compensation, description, or notes.',
      },
      {
        name: 'delete_job_posting',
        desc: 'Remove a job posting and its role-scoped resume, cover letter, and snapshots.',
      },
    ],
  },
  {
    title: 'Resumes, Cover Letters & Versions',
    items: [
      {
        name: 'patch_resume',
        desc: 'Apply surgical edits (summary, bullets, skills, visibility, reorder, style) with automatic pre-edit snapshot.',
      },
      {
        name: 'sync_job_from_master',
        desc: 'Replaces role experience, projects, skills, education, and contact info with Master while preserving custom summary and hide overrides.',
      },
      {
        name: 'freeze_job_snapshot',
        desc: 'Create an immutable submission snapshot of a role resume and cover letter.',
      },
      {
        name: 'update_cover_letter',
        desc: 'Write or update a cover letter in Markdown (auto-snapshots role letters first).',
      },
      {
        name: 'set_document_attachments',
        desc: 'Attach or reorder recommendation letters on a resume or cover letter.',
      },
    ],
  },
  {
    title: 'Contacts CRM',
    items: [
      {
        name: 'list_contacts',
        desc: 'List contacts across the workspace or scoped to a company or role.',
      },
      {
        name: 'upsert_company_contact',
        desc: 'Create or update a company contact (email, LinkedIn, GitHub, notes) and optionally link to a role.',
      },
      {
        name: 'link_role_contact',
        desc: 'Link, update relationship (hiring_manager, recruiter, etc.), or unlink a contact on a role.',
      },
    ],
  },
];

export function McpSettingsPanel({ sseConnected, lastAgentSyncAt }: McpSettingsPanelProps) {
  const [transportTab, setTransportTab] = useState<'http' | 'stdio'>('http');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8787';
  const mcpUrl = `${origin}/mcp`;

  const httpConfig = JSON.stringify(
    {
      mcpServers: {
        'resume-studio': {
          url: mcpUrl,
        },
      },
    },
    null,
    2
  );

  const stdioConfig = JSON.stringify(
    {
      mcpServers: {
        'resume-studio': {
          command: 'npm',
          args: ['--prefix', '/path/to/Resume-Builder/studio', 'run', '--silent', 'mcp'],
        },
      },
    },
    null,
    2
  );

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  };

  return (
    <>
      <div>
        <h2 className="text-lg font-bold text-stone-900">MCP &amp; AI Agent Access</h2>
        <p className="text-xs text-stone-500 mt-0.5">
          Connect Claude, Cursor, Windsurf, or any MCP-compatible agent to create companies, track
          job postings, manage contacts, and tailor resumes &amp; cover letters directly in this
          workspace.
        </p>
      </div>

      {/* Live Status & Endpoint Card */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200/80 flex items-center justify-center text-sky-700">
              <Bot className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-stone-900">Resume Studio MCP Server</h3>
              <p className="text-xs text-stone-500">
                17 tools &middot; 2 resources &middot; 1 tailoring prompt
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {sseConnected ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Wifi className="w-3.5 h-3.5" />
                Live UI Sync Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                <WifiOff className="w-3.5 h-3.5" />
                Reconnecting Live Sync&hellip;
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-stone-50 border border-stone-200/90">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
              Streamable HTTP Endpoint
            </div>
            <code className="text-xs font-mono text-stone-900 break-all">{mcpUrl}</code>
          </div>
          <button
            type="button"
            onClick={() => void copyText('url', mcpUrl)}
            className="h-8 px-3 shrink-0 inline-flex items-center gap-1.5 rounded-md border border-stone-200 bg-white hover:bg-stone-100 text-xs font-medium text-stone-700 transition-colors"
          >
            {copiedKey === 'url' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy URL
              </>
            )}
          </button>
        </div>

        {lastAgentSyncAt && (
          <div className="text-xs text-stone-500 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-emerald-600" />
            Last agent update synced at{' '}
            <span className="font-medium text-stone-700">
              {new Date(lastAgentSyncAt).toLocaleTimeString()}
            </span>
          </div>
        )}
      </div>

      {/* Client Configuration Card */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">Client Configuration</h3>
            <p className="text-xs text-stone-500">
              Paste into your MCP client config (Claude Desktop, Cursor, Windsurf, or Antigravity).
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-stone-100 p-0.5 border border-stone-200/80">
            <button
              type="button"
              onClick={() => setTransportTab('http')}
              className={`h-7 px-3 rounded-md text-xs font-medium transition-colors ${
                transportTab === 'http'
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Streamable HTTP
            </button>
            <button
              type="button"
              onClick={() => setTransportTab('stdio')}
              className={`h-7 px-3 rounded-md text-xs font-medium transition-colors ${
                transportTab === 'stdio'
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Stdio (Local CLI)
            </button>
          </div>
        </div>

        <div className="relative">
          <pre className="p-4 rounded-lg bg-stone-900 text-stone-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {transportTab === 'http' ? httpConfig : stdioConfig}
          </pre>
          <button
            type="button"
            onClick={() =>
              void copyText(transportTab, transportTab === 'http' ? httpConfig : stdioConfig)
            }
            className="absolute top-2.5 right-2.5 h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-stone-800 hover:bg-stone-700 border border-stone-700 text-[11px] font-medium text-stone-100 transition-colors"
          >
            {copiedKey === transportTab ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                Copy JSON
              </>
            )}
          </button>
        </div>

        {transportTab === 'stdio' ? (
          <p className="text-xs text-stone-500 flex items-start gap-2">
            <Terminal className="w-4 h-4 shrink-0 text-stone-400 mt-0.5" />
            <span>
              Replace{' '}
              <code className="bg-stone-100 px-1 rounded">/path/to/Resume-Builder/studio</code>{' '}
              with your local checkout path. Stdio mode talks directly to{' '}
              <code className="bg-stone-100 px-1 rounded">studio/data/studio.db</code> and notifies
              this browser automatically if the Studio server is running.
            </span>
          </p>
        ) : (
          <p className="text-xs text-stone-500 flex items-start gap-2">
            <Radio className="w-4 h-4 shrink-0 text-sky-600 mt-0.5" />
            <span>
              Streamable HTTP shares the live Studio server process, so every agent mutation updates
              the Kanban board, contacts, and Typst preview in real time with zero reload.
            </span>
          </p>
        )}
      </div>

      {/* Safety Note */}
      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-950 space-y-1">
          <div className="font-semibold">Automatic Pre-Edit Snapshots</div>
          <p className="text-emerald-900/85 leading-relaxed">
            Whenever an agent runs <code className="bg-white/80 px-1 rounded">patch_resume</code> or{' '}
            <code className="bg-white/80 px-1 rounded">update_cover_letter</code> on a role
            document, Resume Studio freezes an immutable snapshot first by default. You can inspect
            or restore previous versions anytime from the role&apos;s Details tab.
          </p>
        </div>
      </div>

      {/* Tool Reference */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-stone-900">Available Tools &amp; Resources</h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Resources: <code className="bg-stone-200/70 px-1 rounded">studio://master-profile</code>
            , <code className="bg-stone-200/70 px-1 rounded">studio://pipeline</code> &middot;
            Prompt: <code className="bg-stone-200/70 px-1 rounded">tailor_for_job</code>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {TOOL_GROUPS.map((group) => (
            <div
              key={group.title}
              className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs space-y-2.5"
            >
              <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                {group.title}
              </div>
              <ul className="space-y-2">
                {group.items.map((tool) => (
                  <li key={tool.name} className="text-xs">
                    <code className="font-mono font-semibold text-sky-800 bg-sky-50 px-1.5 py-0.5 rounded">
                      {tool.name}
                    </code>
                    <p className="text-stone-600 mt-0.5 leading-snug">{tool.desc}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
