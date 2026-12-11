import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Camera,
  Check,
  Code2,
  ExternalLink,
  FileJson,
  FileText,
  FolderSync,
  Loader2,
  Mail,
  Palette,
  Paperclip,
  RefreshCw,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_CONFIG,
  JOB_STAGES,
  ResumeDataSchema,
  type AttachmentTargetType,
  type CompanyContactRecord,
  type CompanyRecord,
  type ContactRelationship,
  type CoverLetterRecord,
  type JobPostingRecord,
  type JobStage,
  type RecommendationLetterRecord,
  type ResumeConfig,
  type ResumeData,
  type ResumeRecord,
  type ResumeSnapshotRecord,
  type RoleContactRecord,
} from '@shared/schema';
import {
  applyTemplatePackToConfig,
  getTemplatePack,
  isJobSubmitted,
  type TemplatePackId,
} from '@shared/templates';
import { api, ApiConflictError } from './api';
import { useTypst } from './typst/useTypst';
import { mergePdfsWithAttachments } from './pdf/mergePdf';
import { ExportPdfButton, type PdfExportVariant } from './components/ExportPdfButton';
import { WorkspaceSidebar, type WorkspaceView } from './components/WorkspaceSidebar';
import { ProfileSettingsPage } from './components/ProfileSettingsPage';
import { CompanyPage } from './components/CompanyPage';
import { KanbanBoard } from './components/KanbanBoard';
import { JobDetailsPanel } from './components/JobDetailsPanel';
import type { ContactDraft } from './components/ContactFormCard';
import { NewJobModal } from './components/NewJobModal';
import { VisualEditor } from './components/VisualEditor';
import { JsonEditor } from './components/JsonEditor';
import { StylePanel } from './components/StylePanel';
import { CoverLetterEditor } from './components/CoverLetterEditor';
import { RecommendationsPanel } from './components/RecommendationsPanel';
import { PreviewPane } from './components/PreviewPane';

type ResumeTab = 'details' | 'visual' | 'json' | 'style' | 'letters';
type CoverLetterTab = 'write' | 'style' | 'letters';

export function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [view, setView] = useState<WorkspaceView>('profile');

  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(null);
  const [contacts, setContacts] = useState<CompanyContactRecord[]>([]);
  const [roleContacts, setRoleContacts] = useState<RoleContactRecord[]>([]);
  const [jobs, setJobs] = useState<JobPostingRecord[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [letters, setLetters] = useState<CoverLetterRecord[]>([]);
  const [activeMasterLetterId, setActiveMasterLetterId] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<ResumeSnapshotRecord[]>([]);

  const [recommendations, setRecommendations] = useState<RecommendationLetterRecord[]>([]);
  const [resumeAttachments, setResumeAttachments] = useState<RecommendationLetterRecord[]>([]);
  const [coverLetterAttachments, setCoverLetterAttachments] = useState<RecommendationLetterRecord[]>(
    []
  );
  const [uploadingRecommendation, setUploadingRecommendation] = useState(false);
  const [syncingMaster, setSyncingMaster] = useState(false);
  const [applyingDefaultTemplate, setApplyingDefaultTemplate] = useState(false);

  const [mode, setMode] = useState<'resume' | 'cover-letter'>('resume');
  const [resumeTab, setResumeTab] = useState<ResumeTab>('visual');
  const [coverLetterTab, setCoverLetterTab] = useState<CoverLetterTab>('write');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [sseConnected, setSseConnected] = useState(false);
  const [lastAgentSyncAt, setLastAgentSyncAt] = useState<string | null>(null);
  const [agentSyncToast, setAgentSyncToast] = useState<string | null>(null);
  const [syncConflict, setSyncConflict] = useState<{
    kind: 'resume' | 'letter' | 'job' | 'company';
    id: string;
    label: string;
    useServer: () => void;
    keepLocal: () => void;
  } | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [newJobModalOpen, setNewJobModalOpen] = useState(false);
  const [newJobInitialCompanyId, setNewJobInitialCompanyId] = useState<string | undefined>(
    undefined
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const letterSaveTimerRef = useRef<number | null>(null);
  const jobSaveTimerRef = useRef<number | null>(null);
  const companySaveTimerRef = useRef<number | null>(null);

  // Per-record dirty draft tracking & last-known server timestamps for optimistic concurrency
  const dirtyRecordsRef = useRef({
    resumes: new Set<string>(),
    letters: new Set<string>(),
    jobs: new Set<string>(),
    companies: new Set<string>(),
  });
  const serverUpdatedAtRef = useRef({
    resumes: new Map<string, string>(),
    letters: new Map<string, string>(),
    jobs: new Map<string, string>(),
    companies: new Map<string, string>(),
  });

  const masterResume = useMemo(
    () => resumes.find((r) => r.isMaster) ?? resumes[0] ?? null,
    [resumes]
  );

  const activeCompany = useMemo(
    () => (view === 'company' ? companies.find((c) => c.id === activeCompanyId) ?? null : null),
    [view, companies, activeCompanyId]
  );

  const activeJob = useMemo(
    () => (view === 'role' ? jobs.find((j) => j.id === activeJobId) ?? null : null),
    [view, jobs, activeJobId]
  );

  const activeResume = useMemo(() => {
    if (view === 'role' && activeJob) {
      return resumes.find((r) => r.id === activeJob.resumeId) ?? masterResume;
    }
    return masterResume;
  }, [view, activeJob, resumes, masterResume]);

  const globalCoverLetters = useMemo(() => {
    if (!masterResume) return [];
    return letters.filter((l) => l.resumeId === masterResume.id);
  }, [letters, masterResume]);

  const activeGlobalLetter = useMemo(
    () => globalCoverLetters.find((l) => l.id === activeMasterLetterId) ?? globalCoverLetters[0] ?? null,
    [globalCoverLetters, activeMasterLetterId]
  );

  const scopedLetters = useMemo(() => {
    if (!activeResume) return [];
    const matching = letters.filter((l) => l.resumeId === activeResume.id);
    if (view === 'role') return matching;
    return matching.length > 0 ? matching : letters;
  }, [letters, activeResume, view]);

  const activeLetter = useMemo(() => {
    if (view === 'role' && activeJob?.coverLetterId) {
      return (
        letters.find((l) => l.id === activeJob.coverLetterId) ?? scopedLetters[0] ?? null
      );
    }
    return scopedLetters.find((l) => l.id === activeMasterLetterId) ?? scopedLetters[0] ?? null;
  }, [view, activeJob, letters, scopedLetters, activeMasterLetterId]);

  const activeAttachments = mode === 'resume' ? resumeAttachments : coverLetterAttachments;

  const fullAttachments = useMemo(() => {
    const seen = new Set<string>();
    const combined: RecommendationLetterRecord[] = [];
    for (const item of [...resumeAttachments, ...coverLetterAttachments]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
    return combined;
  }, [resumeAttachments, coverLetterAttachments]);

  const hasCoverLetter = Boolean(activeLetter && activeLetter.bodyMarkdown.trim().length > 0);

  const activeJobSubmitted = useMemo(
    () => Boolean(view === 'role' && activeJob && isJobSubmitted(activeJob)),
    [view, activeJob]
  );

  const templateLockedReason = activeJobSubmitted
    ? 'Template is locked because this application has already been submitted.'
    : undefined;

  const { unsubmittedJobCount, submittedJobCount } = useMemo(() => {
    let unsubmitted = 0;
    let submitted = 0;
    for (const j of jobs) {
      if (isJobSubmitted(j)) submitted++;
      else unsubmitted++;
    }
    return { unsubmittedJobCount: unsubmitted, submittedJobCount: submitted };
  }, [jobs]);

  const masterHasUpdates = Boolean(
    view === 'role' &&
      activeResume &&
      masterResume &&
      activeResume.id !== masterResume.id &&
      activeResume.baseSyncedAt &&
      masterResume.updatedAt > activeResume.baseSyncedAt
  );

  // Initial data load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [
          loadedResumes,
          loadedLetters,
          loadedRecs,
          loadedCompanies,
          loadedJobs,
          loadedContacts,
        ] = await Promise.all([
          api.listResumes(),
          api.listCoverLetters(),
          api.listRecommendations(),
          api.listCompanies(),
          api.listJobs(),
          api.listContacts(),
        ]);
        if (cancelled) return;
        for (const r of loadedResumes) serverUpdatedAtRef.current.resumes.set(r.id, r.updatedAt);
        for (const l of loadedLetters) serverUpdatedAtRef.current.letters.set(l.id, l.updatedAt);
        for (const c of loadedCompanies) serverUpdatedAtRef.current.companies.set(c.id, c.updatedAt);
        for (const j of loadedJobs) serverUpdatedAtRef.current.jobs.set(j.id, j.updatedAt);
        setResumes(loadedResumes);
        setLetters(loadedLetters);
        setActiveMasterLetterId(loadedLetters[0]?.id ?? null);
        setRecommendations(loadedRecs);
        setCompanies(loadedCompanies);
        setJobs(loadedJobs);
        setContacts(loadedContacts);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to connect to studio API');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load resume attachments when active resume changes
  useEffect(() => {
    if (!activeResume?.id) {
      setResumeAttachments([]);
      return;
    }
    let cancelled = false;
    api
      .listAttachments('resume', activeResume.id)
      .then((rows) => {
        if (!cancelled) setResumeAttachments(rows);
      })
      .catch(() => {
        if (!cancelled) setResumeAttachments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeResume?.id]);

  // Load cover letter attachments when active cover letter changes
  useEffect(() => {
    if (!activeLetter?.id) {
      setCoverLetterAttachments([]);
      return;
    }
    let cancelled = false;
    api
      .listAttachments('cover_letter', activeLetter.id)
      .then((rows) => {
        if (!cancelled) setCoverLetterAttachments(rows);
      })
      .catch(() => {
        if (!cancelled) setCoverLetterAttachments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeLetter?.id]);

  // Load snapshots & linked role contacts when viewing a role posting
  useEffect(() => {
    if (!activeJob?.id) {
      setSnapshots([]);
      setRoleContacts([]);
      return;
    }
    let cancelled = false;
    Promise.all([api.listSnapshots(activeJob.id), api.listJobContacts(activeJob.id)])
      .then(([snaps, linkedContacts]) => {
        if (!cancelled) {
          setSnapshots(snaps);
          setRoleContacts(linkedContacts);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSnapshots([]);
          setRoleContacts([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeJob?.id]);

  // Keep latest active IDs & save state in a ref so the SSE listener never reconnects on navigation
  const liveSyncRefs = useRef({
    saveStatus,
    view,
    activeCompanyId,
    activeJobId: activeJob?.id ?? null,
    activeResumeId: activeResume?.id ?? null,
    activeLetterId: activeLetter?.id ?? null,
  });
  liveSyncRefs.current = {
    saveStatus,
    view,
    activeCompanyId,
    activeJobId: activeJob?.id ?? null,
    activeResumeId: activeResume?.id ?? null,
    activeLetterId: activeLetter?.id ?? null,
  };

  // Live Server-Sent Events subscription so MCP agent edits reflect immediately in the UI
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    let closed = false;
    let hasConnectedOnce = false;
    let needsReconnectResync = false;
    let refreshTimer: number | null = null;
    let toastTimer: number | null = null;
    let pendingResources = new Set<string>();

    const es = new EventSource('/api/events');

    const flushRefresh = async () => {
      if (closed) return;
      const resources = pendingResources;
      pendingResources = new Set<string>();

      const all = resources.has('all');
      const fetchResumes = all || resources.has('resumes') || resources.has('jobs');
      const fetchLetters = all || resources.has('cover_letters') || resources.has('jobs');
      const fetchRecs = all || resources.has('recommendations');
      const fetchCompanies = all || resources.has('companies') || resources.has('jobs');
      const fetchJobs = all || resources.has('jobs') || resources.has('companies');
      const fetchContacts = all || resources.has('contacts');
      const fetchSnapshots = all || resources.has('snapshots') || resources.has('jobs');
      const fetchRoleContacts = all || resources.has('contacts') || resources.has('jobs');
      const fetchAttachments =
        all || resources.has('attachments') || resources.has('recommendations') || resources.has('jobs');

      try {
        const [
          loadedResumes,
          loadedLetters,
          loadedRecs,
          loadedCompanies,
          loadedJobs,
          loadedContacts,
        ] = await Promise.all([
          fetchResumes ? api.listResumes() : Promise.resolve(null),
          fetchLetters ? api.listCoverLetters() : Promise.resolve(null),
          fetchRecs ? api.listRecommendations() : Promise.resolve(null),
          fetchCompanies ? api.listCompanies() : Promise.resolve(null),
          fetchJobs ? api.listJobs() : Promise.resolve(null),
          fetchContacts ? api.listContacts() : Promise.resolve(null),
        ]);
        if (closed) return;

        // Re-read per-record dirty sets and active IDs AFTER requests finish so typing
        // started mid-fetch is never rolled back, and clean records still update freely.
        const dirty = dirtyRecordsRef.current;
        const versions = serverUpdatedAtRef.current;

        if (loadedResumes) {
          setResumes((prev) => {
            const prevById = new Map(prev.map((r) => [r.id, r]));
            return loadedResumes.map((r) => {
              if (dirty.resumes.has(r.id) && prevById.has(r.id)) {
                return prevById.get(r.id)!;
              }
              versions.resumes.set(r.id, r.updatedAt);
              return r;
            });
          });
        }
        if (loadedLetters) {
          setLetters((prev) => {
            const prevById = new Map(prev.map((l) => [l.id, l]));
            return loadedLetters.map((l) => {
              if (dirty.letters.has(l.id) && prevById.has(l.id)) {
                return prevById.get(l.id)!;
              }
              versions.letters.set(l.id, l.updatedAt);
              return l;
            });
          });
        }
        if (loadedJobs) {
          setJobs((prev) => {
            const prevById = new Map(prev.map((j) => [j.id, j]));
            return loadedJobs.map((j) => {
              if (dirty.jobs.has(j.id) && prevById.has(j.id)) {
                return prevById.get(j.id)!;
              }
              versions.jobs.set(j.id, j.updatedAt);
              return j;
            });
          });
        }
        if (loadedCompanies) {
          setCompanies((prev) => {
            const prevById = new Map(prev.map((c) => [c.id, c]));
            return loadedCompanies.map((c) => {
              if (dirty.companies.has(c.id) && prevById.has(c.id)) {
                return prevById.get(c.id)!;
              }
              versions.companies.set(c.id, c.updatedAt);
              return c;
            });
          });
        }
        if (loadedRecs) setRecommendations(loadedRecs);
        if (loadedContacts) setContacts(loadedContacts);

        const state = liveSyncRefs.current;

        // Handle deleted active entities and targeted role sub-resources
        if (state.view === 'role' && state.activeJobId) {
          const targetJobId = state.activeJobId;
          if (loadedJobs && !loadedJobs.some((j) => j.id === targetJobId)) {
            setActiveJobId(null);
            setView('kanban');
          } else if (fetchSnapshots || fetchRoleContacts) {
            const [snaps, linkedContacts] = await Promise.all([
              fetchSnapshots ? api.listSnapshots(targetJobId) : Promise.resolve(null),
              fetchRoleContacts ? api.listJobContacts(targetJobId) : Promise.resolve(null),
            ]);
            if (!closed && liveSyncRefs.current.activeJobId === targetJobId) {
              if (snaps) setSnapshots(snaps);
              if (linkedContacts) setRoleContacts(linkedContacts);
            }
          }
        } else if (state.view === 'company' && state.activeCompanyId) {
          if (loadedCompanies && !loadedCompanies.some((c) => c.id === state.activeCompanyId)) {
            setActiveCompanyId(null);
            setView('kanban');
          }
        }

        // Refresh attachments for currently viewed documents only when relevant
        if (fetchAttachments) {
          const targetResumeId = liveSyncRefs.current.activeResumeId;
          if (targetResumeId) {
            api
              .listAttachments('resume', targetResumeId)
              .then((rows) => {
                if (!closed && liveSyncRefs.current.activeResumeId === targetResumeId) {
                  setResumeAttachments(rows);
                }
              })
              .catch(() => {});
          }
          const targetLetterId = liveSyncRefs.current.activeLetterId;
          if (targetLetterId) {
            api
              .listAttachments('cover_letter', targetLetterId)
              .then((rows) => {
                if (!closed && liveSyncRefs.current.activeLetterId === targetLetterId) {
                  setCoverLetterAttachments(rows);
                }
              })
              .catch(() => {});
          }
        }
      } catch {
        // Ignore transient network errors; next event or reconnect will resync
      }
    };

    const scheduleRefresh = (resource: string) => {
      pendingResources.add(resource);
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        void flushRefresh();
      }, 150);
    };

    const handleConnected = () => {
      if (closed) return;
      setSseConnected(true);
      if (hasConnectedOnce && needsReconnectResync) {
        needsReconnectResync = false;
        scheduleRefresh('all');
      }
      hasConnectedOnce = true;
    };

    const handleChange = (event: MessageEvent) => {
      if (closed) return;
      let resource = 'all';
      try {
        const parsed = JSON.parse(event.data) as {
          resource?: string;
          source?: string;
          timestamp?: string;
        };
        resource = parsed.resource ?? 'all';
        if (parsed.source === 'mcp') {
          setLastAgentSyncAt(parsed.timestamp ?? new Date().toISOString());
          const labelMap: Record<string, string> = {
            companies: 'companies',
            jobs: 'job postings',
            resumes: 'resume',
            cover_letters: 'cover letter',
            contacts: 'contacts',
            attachments: 'attachments',
            snapshots: 'snapshots',
          };
          const label = labelMap[resource] ?? 'workspace';
          setAgentSyncToast(`Agent updated ${label}`);
          if (toastTimer) window.clearTimeout(toastTimer);
          toastTimer = window.setTimeout(() => {
            if (!closed) setAgentSyncToast(null);
          }, 3200);
        }
      } catch {
        resource = 'all';
      }

      scheduleRefresh(resource);
    };

    es.onopen = handleConnected;
    es.addEventListener('connected', handleConnected);
    es.addEventListener('change', handleChange as EventListener);
    es.onerror = () => {
      if (!closed) {
        setSseConnected(false);
        if (hasConnectedOnce) needsReconnectResync = true;
      }
    };

    return () => {
      closed = true;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      if (toastTimer) window.clearTimeout(toastTimer);
      es.close();
    };
  }, []);

  // Typst WASM live preview
  const preview = useTypst(
    mode,
    activeResume?.data ?? null,
    activeResume?.config ?? null,
    activeLetter?.bodyMarkdown ?? ''
  );

  // Debounced autosave helpers with optimistic concurrency so browser saves never silently clobber agent edits
  const scheduleResumeSave = useCallback(
    (id: string, payload: { title?: string; data?: ResumeData; config?: ResumeConfig }) => {
      dirtyRecordsRef.current.resumes.add(id);
      setSaveStatus('dirty');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(async () => {
        setSaveStatus('saving');
        const expectedUpdatedAt = serverUpdatedAtRef.current.resumes.get(id);
        try {
          const updated = await api.updateResume(id, { ...payload, expectedUpdatedAt });
          serverUpdatedAtRef.current.resumes.set(updated.id, updated.updatedAt);
          dirtyRecordsRef.current.resumes.delete(id);
          setResumes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          setSyncConflict((prev) => (prev?.kind === 'resume' && prev.id === id ? null : prev));
          setSaveStatus('saved');
        } catch (err) {
          if (err instanceof ApiConflictError) {
            const serverRecord = err.current as ResumeRecord;
            setSaveStatus('error');
            setSyncConflict({
              kind: 'resume',
              id,
              label: `Resume "${serverRecord.title}"`,
              useServer: () => {
                serverUpdatedAtRef.current.resumes.set(serverRecord.id, serverRecord.updatedAt);
                dirtyRecordsRef.current.resumes.delete(id);
                setResumes((prev) => prev.map((r) => (r.id === serverRecord.id ? serverRecord : r)));
                setSyncConflict(null);
                setSaveStatus('saved');
              },
              keepLocal: async () => {
                setSaveStatus('saving');
                try {
                  const forced = await api.updateResume(id, payload);
                  serverUpdatedAtRef.current.resumes.set(forced.id, forced.updatedAt);
                  dirtyRecordsRef.current.resumes.delete(id);
                  setResumes((prev) => prev.map((r) => (r.id === forced.id ? forced : r)));
                  setSyncConflict(null);
                  setSaveStatus('saved');
                } catch {
                  setSaveStatus('error');
                }
              },
            });
          } else {
            setSaveStatus('error');
          }
        }
      }, 450);
    },
    []
  );

  const scheduleLetterSave = useCallback(
    (id: string, payload: { title?: string; company?: string; bodyMarkdown?: string }) => {
      dirtyRecordsRef.current.letters.add(id);
      setSaveStatus('dirty');
      if (letterSaveTimerRef.current) window.clearTimeout(letterSaveTimerRef.current);
      letterSaveTimerRef.current = window.setTimeout(async () => {
        setSaveStatus('saving');
        const expectedUpdatedAt = serverUpdatedAtRef.current.letters.get(id);
        try {
          const updated = await api.updateCoverLetter(id, { ...payload, expectedUpdatedAt });
          serverUpdatedAtRef.current.letters.set(updated.id, updated.updatedAt);
          dirtyRecordsRef.current.letters.delete(id);
          setLetters((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
          setSyncConflict((prev) => (prev?.kind === 'letter' && prev.id === id ? null : prev));
          setSaveStatus('saved');
        } catch (err) {
          if (err instanceof ApiConflictError) {
            const serverRecord = err.current as CoverLetterRecord;
            setSaveStatus('error');
            setSyncConflict({
              kind: 'letter',
              id,
              label: `Cover Letter "${serverRecord.title}"`,
              useServer: () => {
                serverUpdatedAtRef.current.letters.set(serverRecord.id, serverRecord.updatedAt);
                dirtyRecordsRef.current.letters.delete(id);
                setLetters((prev) => prev.map((l) => (l.id === serverRecord.id ? serverRecord : l)));
                setSyncConflict(null);
                setSaveStatus('saved');
              },
              keepLocal: async () => {
                setSaveStatus('saving');
                try {
                  const forced = await api.updateCoverLetter(id, payload);
                  serverUpdatedAtRef.current.letters.set(forced.id, forced.updatedAt);
                  dirtyRecordsRef.current.letters.delete(id);
                  setLetters((prev) => prev.map((l) => (l.id === forced.id ? forced : l)));
                  setSyncConflict(null);
                  setSaveStatus('saved');
                } catch {
                  setSaveStatus('error');
                }
              },
            });
          } else {
            setSaveStatus('error');
          }
        }
      }, 450);
    },
    []
  );

  const scheduleJobSave = useCallback(
    (
      id: string,
      payload: Partial<
        Pick<
          JobPostingRecord,
          'title' | 'stage' | 'url' | 'location' | 'compensation' | 'description' | 'notes'
        >
      >
    ) => {
      dirtyRecordsRef.current.jobs.add(id);
      setSaveStatus('dirty');
      if (jobSaveTimerRef.current) window.clearTimeout(jobSaveTimerRef.current);
      jobSaveTimerRef.current = window.setTimeout(async () => {
        setSaveStatus('saving');
        const expectedUpdatedAt = serverUpdatedAtRef.current.jobs.get(id);
        try {
          const updated = await api.updateJob(id, { ...payload, expectedUpdatedAt });
          serverUpdatedAtRef.current.jobs.set(updated.id, updated.updatedAt);
          dirtyRecordsRef.current.jobs.delete(id);
          setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
          setSyncConflict((prev) => (prev?.kind === 'job' && prev.id === id ? null : prev));
          setSaveStatus('saved');
        } catch (err) {
          if (err instanceof ApiConflictError) {
            const serverRecord = err.current as JobPostingRecord;
            setSaveStatus('error');
            setSyncConflict({
              kind: 'job',
              id,
              label: `Role "${serverRecord.title}"`,
              useServer: () => {
                serverUpdatedAtRef.current.jobs.set(serverRecord.id, serverRecord.updatedAt);
                dirtyRecordsRef.current.jobs.delete(id);
                setJobs((prev) => prev.map((j) => (j.id === serverRecord.id ? serverRecord : j)));
                setSyncConflict(null);
                setSaveStatus('saved');
              },
              keepLocal: async () => {
                setSaveStatus('saving');
                try {
                  const forced = await api.updateJob(id, payload);
                  serverUpdatedAtRef.current.jobs.set(forced.id, forced.updatedAt);
                  dirtyRecordsRef.current.jobs.delete(id);
                  setJobs((prev) => prev.map((j) => (j.id === forced.id ? forced : j)));
                  setSyncConflict(null);
                  setSaveStatus('saved');
                } catch {
                  setSaveStatus('error');
                }
              },
            });
          } else {
            setSaveStatus('error');
          }
        }
      }, 400);
    },
    []
  );

  // Resume edit handlers
  const handleResumeDataChange = useCallback(
    (nextData: ResumeData) => {
      if (!activeResume) return;
      setResumes((prev) =>
        prev.map((r) => (r.id === activeResume.id ? { ...r, data: nextData } : r))
      );
      scheduleResumeSave(activeResume.id, { data: nextData });
    },
    [activeResume, scheduleResumeSave]
  );

  const handleResumeConfigChange = useCallback(
    (nextConfig: ResumeConfig) => {
      if (!activeResume) return;
      const safeConfig = activeJobSubmitted
        ? {
            ...nextConfig,
            template_name: activeResume.config.template_name,
            cover_letter_template_name: activeResume.config.cover_letter_template_name,
          }
        : nextConfig;
      setResumes((prev) =>
        prev.map((r) => (r.id === activeResume.id ? { ...r, config: safeConfig } : r))
      );
      scheduleResumeSave(activeResume.id, { config: safeConfig });
    },
    [activeResume, activeJobSubmitted, scheduleResumeSave]
  );

  const handleSelectPreviewTemplate = useCallback(
    (templateId: TemplatePackId) => {
      if (!activeResume || activeJobSubmitted) return;
      handleResumeConfigChange(applyTemplatePackToConfig(activeResume.config, templateId));
    },
    [activeResume, activeJobSubmitted, handleResumeConfigChange]
  );

  const handleApplyDefaultTemplateToUnsubmitted = useCallback(async () => {
    if (!masterResume) return;
    setApplyingDefaultTemplate(true);
    try {
      if (saveTimerRef.current && dirtyRecordsRef.current.resumes.has(masterResume.id)) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const targetTemplateId = getTemplatePack(masterResume.config.template_name).id;
      const res = await api.applyDefaultTemplateToUnsubmitted(targetTemplateId);
      const updatedMap = new Map<string, ResumeRecord>();
      updatedMap.set(res.masterResume.id, res.masterResume);
      for (const r of res.updatedResumes) {
        updatedMap.set(r.id, r);
      }
      for (const [id, rec] of updatedMap) {
        serverUpdatedAtRef.current.resumes.set(id, rec.updatedAt);
        dirtyRecordsRef.current.resumes.delete(id);
      }
      setResumes((prev) => prev.map((r) => updatedMap.get(r.id) ?? r));
      setSaveStatus('saved');
      setAgentSyncToast(
        `Applied ${getTemplatePack(res.templateId).name} to ${res.updatedCount} unsubmitted job${res.updatedCount === 1 ? '' : 's'}${
          res.skippedSubmittedCount > 0
            ? ` (${res.skippedSubmittedCount} submitted locked)`
            : ''
        }`
      );
      window.setTimeout(() => setAgentSyncToast(null), 3500);
    } catch (err) {
      setAgentSyncToast(err instanceof Error ? err.message : 'Failed to apply default template');
      window.setTimeout(() => setAgentSyncToast(null), 3500);
    } finally {
      setApplyingDefaultTemplate(false);
    }
  }, [masterResume]);

  // Company & Job Posting handlers
  const handleOpenNewJobModal = (companyId?: string) => {
    setNewJobInitialCompanyId(companyId);
    setNewJobModalOpen(true);
  };

  const handleCreateJob = async (input: {
    companyId?: string;
    companyName?: string;
    title: string;
    stage: JobStage;
    url: string;
    location: string;
    compensation: string;
    description: string;
    sourceCoverLetterId?: string;
  }) => {
    const result = await api.createJob(input);
    serverUpdatedAtRef.current.companies.set(result.company.id, result.company.updatedAt);
    serverUpdatedAtRef.current.jobs.set(result.job.id, result.job.updatedAt);
    serverUpdatedAtRef.current.resumes.set(result.resume.id, result.resume.updatedAt);
    serverUpdatedAtRef.current.letters.set(result.coverLetter.id, result.coverLetter.updatedAt);
    setCompanies((prev) => {
      if (prev.some((c) => c.id === result.company.id)) return prev;
      return [...prev, result.company].sort((a, b) => a.name.localeCompare(b.name));
    });
    setJobs((prev) => [result.job, ...prev]);
    setResumes((prev) => [result.resume, ...prev]);
    setLetters((prev) => [result.coverLetter, ...prev]);
    setActiveJobId(result.job.id);
    setView('role');
    setMode('resume');
    setResumeTab('details');
  };

  const handleSelectJob = (jobId: string) => {
    setActiveJobId(jobId);
    setView('role');
  };

  const handleSelectCompany = (companyId: string) => {
    setActiveCompanyId(companyId);
    setView('company');
  };

  const handleUpdateCompany = (
    companyId: string,
    patch: Partial<Pick<CompanyRecord, 'name' | 'website' | 'notes'>>
  ) => {
    dirtyRecordsRef.current.companies.add(companyId);
    setCompanies((prev) => prev.map((c) => (c.id === companyId ? { ...c, ...patch } : c)));
    if (patch.name) {
      setJobs((prev) =>
        prev.map((j) => (j.companyId === companyId ? { ...j, companyName: patch.name! } : j))
      );
    }
    setSaveStatus('dirty');
    if (companySaveTimerRef.current) window.clearTimeout(companySaveTimerRef.current);
    companySaveTimerRef.current = window.setTimeout(async () => {
      setSaveStatus('saving');
      const expectedUpdatedAt = serverUpdatedAtRef.current.companies.get(companyId);
      try {
        const updated = await api.updateCompany(companyId, { ...patch, expectedUpdatedAt });
        serverUpdatedAtRef.current.companies.set(updated.id, updated.updatedAt);
        dirtyRecordsRef.current.companies.delete(companyId);
        setCompanies((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        setSyncConflict((prev) =>
          prev?.kind === 'company' && prev.id === companyId ? null : prev
        );
        setSaveStatus('saved');
      } catch (err) {
        if (err instanceof ApiConflictError) {
          const serverRecord = err.current as CompanyRecord;
          setSaveStatus('error');
          setSyncConflict({
            kind: 'company',
            id: companyId,
            label: `Company "${serverRecord.name}"`,
            useServer: () => {
              serverUpdatedAtRef.current.companies.set(serverRecord.id, serverRecord.updatedAt);
              dirtyRecordsRef.current.companies.delete(companyId);
              setCompanies((prev) =>
                prev.map((c) => (c.id === serverRecord.id ? serverRecord : c))
              );
              setSyncConflict(null);
              setSaveStatus('saved');
            },
            keepLocal: async () => {
              setSaveStatus('saving');
              try {
                const forced = await api.updateCompany(companyId, patch);
                serverUpdatedAtRef.current.companies.set(forced.id, forced.updatedAt);
                dirtyRecordsRef.current.companies.delete(companyId);
                setCompanies((prev) => prev.map((c) => (c.id === forced.id ? forced : c)));
                setSyncConflict(null);
                setSaveStatus('saved');
              } catch {
                setSaveStatus('error');
              }
            },
          });
        } else {
          setSaveStatus('error');
        }
      }
    }, 400);
  };

  // Contact CRUD & Role Contact Linking
  const handleCreateCompanyContact = async (companyId: string, draft: ContactDraft) => {
    const created = await api.createContact({
      companyId,
      name: draft.name,
      title: draft.title,
      email: draft.email,
      phone: draft.phone,
      linkedin: draft.linkedin,
      github: draft.github,
      twitter: draft.twitter,
      website: draft.website,
      notes: draft.notes,
    });
    setContacts((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  };

  const handleUpdateContact = async (contactId: string, draft: ContactDraft) => {
    const updated = await api.updateContact(contactId, {
      name: draft.name,
      title: draft.title,
      email: draft.email,
      phone: draft.phone,
      linkedin: draft.linkedin,
      github: draft.github,
      twitter: draft.twitter,
      website: draft.website,
      notes: draft.notes,
    });
    setContacts((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c)).sort((a, b) => a.name.localeCompare(b.name))
    );
    setRoleContacts((prev) =>
      prev.map((rc) => (rc.id === updated.id ? { ...updated, relationship: rc.relationship } : rc))
    );
  };

  const handleDeleteContact = async (contactId: string) => {
    await api.deleteContact(contactId);
    setContacts((prev) => prev.filter((c) => c.id !== contactId));
    setRoleContacts((prev) => prev.filter((rc) => rc.id !== contactId));
    // Refresh jobs to keep contactCount accurate across all roles without clobbering dirty drafts
    const refreshedJobs = await api.listJobs();
    setJobs((prev) => {
      const prevById = new Map(prev.map((j) => [j.id, j]));
      return refreshedJobs.map((j) => {
        if (dirtyRecordsRef.current.jobs.has(j.id) && prevById.has(j.id)) {
          return { ...prevById.get(j.id)!, contactCount: j.contactCount };
        }
        serverUpdatedAtRef.current.jobs.set(j.id, j.updatedAt);
        return j;
      });
    });
  };

  const handleLinkJobContact = async (
    jobId: string,
    contactId: string,
    relationship: ContactRelationship
  ) => {
    const updated = await api.linkJobContact(jobId, contactId, relationship);
    setRoleContacts(updated);
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, contactCount: updated.length } : j))
    );
  };

  const handleUnlinkJobContact = async (jobId: string, contactId: string) => {
    const updated = await api.unlinkJobContact(jobId, contactId);
    setRoleContacts(updated);
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, contactCount: updated.length } : j))
    );
  };

  const handleCreateAndLinkRoleContact = async (
    job: JobPostingRecord,
    draft: ContactDraft
  ) => {
    const created = await handleCreateCompanyContact(job.companyId, draft);
    await handleLinkJobContact(job.id, created.id, draft.relationship ?? 'hiring_manager');
  };

  const handleUpdateJob = (
    jobId: string,
    patch: Partial<
      Pick<
        JobPostingRecord,
        'title' | 'stage' | 'url' | 'location' | 'compensation' | 'description' | 'notes'
      >
    >
  ) => {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, ...patch } : j)));
    scheduleJobSave(jobId, patch);
  };

  const handleQuickStageChange = async (jobId: string, stage: JobStage) => {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, stage } : j)));
    try {
      const updated = await api.updateJob(jobId, { stage });
      serverUpdatedAtRef.current.jobs.set(updated.id, updated.updatedAt);
      dirtyRecordsRef.current.jobs.delete(updated.id);
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
    } catch {
      setSaveStatus('error');
    }
  };

  const handleDeleteJob = async (job: JobPostingRecord) => {
    if (
      !window.confirm(
        `Delete "${job.title}" at ${job.companyName} along with its tailored resume and snapshots?`
      )
    ) {
      return;
    }
    await api.deleteJob(job.id);
    setJobs((prev) => prev.filter((j) => j.id !== job.id));
    setResumes((prev) => prev.filter((r) => r.id !== job.resumeId || r.isMaster));
    if (job.coverLetterId) {
      setLetters((prev) => prev.filter((l) => l.id !== job.coverLetterId));
    }
    setActiveJobId(null);
    setView('kanban');
  };

  const handleDeleteCompany = async (company: CompanyRecord) => {
    const count = jobs.filter((j) => j.companyId === company.id).length;
    if (
      !window.confirm(
        `Delete "${company.name}"${count > 0 ? ` and all ${count} of its role postings` : ''}?`
      )
    ) {
      return;
    }
    await api.deleteCompany(company.id);
    const removedJobs = jobs.filter((j) => j.companyId === company.id);
    const removedResumeIds = new Set(removedJobs.map((j) => j.resumeId));
    const removedCoverIds = new Set(
      removedJobs.map((j) => j.coverLetterId).filter(Boolean) as string[]
    );
    setCompanies((prev) => prev.filter((c) => c.id !== company.id));
    setContacts((prev) => prev.filter((c) => c.companyId !== company.id));
    setJobs((prev) => prev.filter((j) => j.companyId !== company.id));
    setResumes((prev) => prev.filter((r) => !removedResumeIds.has(r.id) || r.isMaster));
    setLetters((prev) => prev.filter((l) => !removedCoverIds.has(l.id)));
    if ((activeJob && activeJob.companyId === company.id) || activeCompanyId === company.id) {
      setActiveJobId(null);
      setActiveCompanyId(null);
      setView('kanban');
    }
  };

  const handleSyncFromMaster = async (preserveCustomSummary: boolean) => {
    if (!activeJob) return;
    setSyncingMaster(true);
    try {
      const synced = await api.syncJobFromMaster(activeJob.id, preserveCustomSummary);
      serverUpdatedAtRef.current.resumes.set(synced.id, synced.updatedAt);
      dirtyRecordsRef.current.resumes.delete(synced.id);
      setResumes((prev) => prev.map((r) => (r.id === synced.id ? synced : r)));
      setSyncConflict((prev) => (prev?.kind === 'resume' && prev.id === synced.id ? null : prev));
    } finally {
      setSyncingMaster(false);
    }
  };

  const handleCreateSnapshot = async (label: string) => {
    if (!activeJob) return;
    const created = await api.createSnapshot(activeJob.id, label);
    setSnapshots((prev) => [created, ...prev]);
    setJobs((prev) =>
      prev.map((j) => (j.id === activeJob.id ? { ...j, snapshotCount: j.snapshotCount + 1 } : j))
    );
  };

  const handleRestoreSnapshot = async (snapshotId: string) => {
    if (!activeJob) return;
    const restored = await api.restoreSnapshot(activeJob.id, snapshotId);
    serverUpdatedAtRef.current.resumes.set(restored.resume.id, restored.resume.updatedAt);
    dirtyRecordsRef.current.resumes.delete(restored.resume.id);
    setResumes((prev) => prev.map((r) => (r.id === restored.resume.id ? restored.resume : r)));
    if (restored.coverLetter) {
      serverUpdatedAtRef.current.letters.set(
        restored.coverLetter.id,
        restored.coverLetter.updatedAt
      );
      dirtyRecordsRef.current.letters.delete(restored.coverLetter.id);
      setLetters((prev) =>
        prev.map((l) => (l.id === restored.coverLetter!.id ? restored.coverLetter! : l))
      );
    }
    setSyncConflict((prev) =>
      prev &&
      ((prev.kind === 'resume' && prev.id === restored.resume.id) ||
        (prev.kind === 'letter' && restored.coverLetter && prev.id === restored.coverLetter.id))
        ? null
        : prev
    );

    // Reload restored attachment lists immediately so UI & PDF export match the snapshot
    const [restoredResumeAtts, restoredCoverAtts] = await Promise.all([
      api.listAttachments('resume', restored.resume.id),
      restored.coverLetter
        ? api.listAttachments('cover_letter', restored.coverLetter.id)
        : Promise.resolve(null),
    ]);
    if (liveSyncRefs.current.activeResumeId === restored.resume.id) {
      setResumeAttachments(restoredResumeAtts);
    }
    if (
      restored.coverLetter &&
      restoredCoverAtts &&
      liveSyncRefs.current.activeLetterId === restored.coverLetter.id
    ) {
      setCoverLetterAttachments(restoredCoverAtts);
    }
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    if (!activeJob) return;
    await api.deleteSnapshot(activeJob.id, snapshotId);
    setSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
    setJobs((prev) =>
      prev.map((j) =>
        j.id === activeJob.id ? { ...j, snapshotCount: Math.max(0, j.snapshotCount - 1) } : j
      )
    );
  };

  // Repo import / JSON import / export / PDF download
  const handleSeedFromRepo = async () => {
    const imported = await api.seedFromRepo();
    if (masterResume) {
      const updated = await api.updateResume(masterResume.id, {
        data: imported.data,
        config: imported.config,
      });
      await api.deleteResume(imported.id);
      serverUpdatedAtRef.current.resumes.set(updated.id, updated.updatedAt);
      dirtyRecordsRef.current.resumes.delete(updated.id);
      setResumes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSyncConflict((prev) => (prev?.kind === 'resume' && prev.id === updated.id ? null : prev));
      setView('master');
    } else {
      serverUpdatedAtRef.current.resumes.set(imported.id, imported.updatedAt);
      setResumes((prev) => [imported, ...prev]);
    }
  };

  const handleImportJson = async (text: string) => {
    if (!activeResume) return;
    try {
      const parsed = ResumeDataSchema.parse(JSON.parse(text));
      handleResumeDataChange(parsed);
    } catch (err) {
      window.alert(`Invalid resume JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleExportJson = () => {
    if (!activeResume) return;
    const blob = new Blob([JSON.stringify(activeResume.data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = activeJob
      ? `${activeJob.companyName}-${activeJob.title}`
      : activeResume.title;
    a.download = `${slug.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'resume'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = async (variant: PdfExportVariant) => {
    if (!activeResume) return;
    if (variant === 'cover-letter-only' && !hasCoverLetter) return;

    setExportingPdf(true);
    try {
      let finalPdfBytes: Uint8Array;
      const jobSuffix = activeJob ? `-${activeJob.companyName}-${activeJob.title}` : '';
      let baseFilename: string;

      if (variant === 'cover-letter-only') {
        finalPdfBytes = await preview.compilePdf('cover-letter');
        baseFilename = `${
          activeJob
            ? `${activeJob.companyName}-${activeJob.title}`
            : activeLetter?.title || 'cover-letter'
        }-cover-letter`;
      } else if (variant === 'resume-only') {
        finalPdfBytes = await preview.compilePdf('resume');
        baseFilename = `${activeResume.data.name || 'resume'}${jobSuffix}-resume`;
      } else if (variant === 'resume-with-attachments') {
        const resumePdf = await preview.compilePdf('resume');
        finalPdfBytes = await mergePdfsWithAttachments([resumePdf], resumeAttachments);
        baseFilename = `${activeResume.data.name || 'resume'}${jobSuffix}-resume`;
      } else {
        // Full PDF: Cover letter (when present) + Resume + attached recommendation letters
        const docs: Uint8Array[] = [];
        if (hasCoverLetter) {
          docs.push(await preview.compilePdf('cover-letter'));
        }
        docs.push(await preview.compilePdf('resume'));
        finalPdfBytes = await mergePdfsWithAttachments(docs, fullAttachments);
        baseFilename = `${activeResume.data.name || 'application'}${jobSuffix}-${
          hasCoverLetter ? 'application' : 'resume'
        }`;
      }

      const blob = new Blob([new Uint8Array(finalPdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseFilename.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      window.alert(`PDF export failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setExportingPdf(false);
    }
  };

  // Cover letter CRUD
  const handleCreateLetter = async () => {
    if (!activeResume) return;
    const companyName = activeJob?.companyName ?? 'Global Template';
    const created = await api.createCoverLetter({
      resumeId: activeResume.id,
      title: activeJob ? `${companyName} — ${activeJob.title}` : `Global Cover Letter ${globalCoverLetters.length + 1}`,
      company: activeJob ? companyName : '',
      bodyMarkdown: activeJob
        ? `Dear ${companyName} Hiring Team,\n\nI am excited to apply for this role.\n\nBest regards,\n\n${activeResume.data.name}`
        : `Dear {{company}} Hiring Team,\n\nI am excited to apply for the **{{role}}** role at **{{company}}**.\n\nBest regards,\n\n${activeResume.data.name}`,
    });
    serverUpdatedAtRef.current.letters.set(created.id, created.updatedAt);
    setLetters((prev) => [created, ...prev]);
    setActiveMasterLetterId(created.id);
    setCoverLetterTab('write');
  };

  const handleUploadGlobalLetter = async (title: string, bodyMarkdown: string) => {
    if (!masterResume) return;
    const created = await api.createCoverLetter({
      resumeId: masterResume.id,
      title,
      company: '',
      bodyMarkdown,
    });
    serverUpdatedAtRef.current.letters.set(created.id, created.updatedAt);
    setLetters((prev) => [created, ...prev]);
    setActiveMasterLetterId(created.id);
  };

  const handleDeleteLetter = async (id: string) => {
    await api.deleteCoverLetter(id);
    const remaining = letters.filter((l) => l.id !== id);
    setLetters(remaining);
    setActiveMasterLetterId(remaining[0]?.id ?? null);
  };

  const handleLetterChange = (
    patch: Partial<Pick<CoverLetterRecord, 'title' | 'company' | 'bodyMarkdown'>>
  ) => {
    if (!activeLetter) return;
    setLetters((prev) => prev.map((l) => (l.id === activeLetter.id ? { ...l, ...patch } : l)));
    scheduleLetterSave(activeLetter.id, patch);
  };

  // Recommendations & Attachments handlers
  const handleSetAttachedIds = useCallback(
    async (targetType: AttachmentTargetType, targetId: string, letterIds: string[]) => {
      setSaveStatus('saving');
      try {
        const updated = await api.setAttachments(targetType, targetId, letterIds);
        if (targetType === 'resume') {
          setResumeAttachments(updated);
        } else {
          setCoverLetterAttachments(updated);
        }
        // Keep job badge counts in sync
        setJobs((prev) =>
          prev.map((j) => {
            if (j.resumeId === targetId || j.coverLetterId === targetId) {
              const otherCount =
                targetType === 'resume' ? coverLetterAttachments.length : resumeAttachments.length;
              return { ...j, attachmentCount: updated.length + otherCount };
            }
            return j;
          })
        );
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    },
    [coverLetterAttachments.length, resumeAttachments.length]
  );

  const handleUploadRecommendations = useCallback(
    async (
      files: FileList | File[],
      autoAttach: boolean,
      targetType: AttachmentTargetType,
      targetId: string | null,
      currentAttached: RecommendationLetterRecord[]
    ) => {
      setUploadingRecommendation(true);
      try {
        const uploaded: RecommendationLetterRecord[] = [];
        for (const file of Array.from(files)) {
          const rec = await api.uploadRecommendation(file);
          uploaded.push(rec);
        }
        setRecommendations((prev) => [...uploaded.reverse(), ...prev]);

        if (autoAttach && targetId && uploaded.length > 0) {
          const nextIds = [...currentAttached.map((l) => l.id), ...uploaded.map((l) => l.id)];
          await handleSetAttachedIds(targetType, targetId, nextIds);
        }
      } finally {
        setUploadingRecommendation(false);
      }
    },
    [handleSetAttachedIds]
  );

  const handleUpdateRecommendation = useCallback(
    async (id: string, patch: { title?: string; authorName?: string; authorTitle?: string }) => {
      const updated = await api.updateRecommendation(id, patch);
      setRecommendations((prev) => prev.map((r) => (r.id === id ? updated : r)));
      setResumeAttachments((prev) => prev.map((r) => (r.id === id ? updated : r)));
      setCoverLetterAttachments((prev) => prev.map((r) => (r.id === id ? updated : r)));
    },
    []
  );

  const handleDeleteRecommendation = useCallback(async (id: string) => {
    await api.deleteRecommendation(id);
    setRecommendations((prev) => prev.filter((r) => r.id !== id));
    setResumeAttachments((prev) => prev.filter((r) => r.id !== id));
    setCoverLetterAttachments((prev) => prev.filter((r) => r.id !== id));
  }, []);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-stone-100 text-stone-600 text-sm">
        Loading Resume Studio…
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="h-full flex items-center justify-center bg-stone-100 p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-5 shadow-xs space-y-2">
          <div className="font-semibold text-red-700 text-sm">Could not reach Studio API</div>
          <p className="text-xs text-stone-600">{loadError}</p>
          <p className="text-xs text-stone-500">
            Make sure the server is running via{' '}
            <code className="font-mono bg-stone-100 px-1 rounded">npm run dev</code>.
          </p>
        </div>
      </div>
    );
  }

  // Ensure Master view never stays stuck on role-only 'details' tab
  const effectiveResumeTab: ResumeTab =
    view === 'master' && resumeTab === 'details' ? 'visual' : resumeTab;

  return (
    <div className="h-full flex bg-stone-100 overflow-hidden">
      {/* Persistent Left Workspace Sidebar */}
      <WorkspaceSidebar
        collapsed={sidebarCollapsed}
        view={view}
        companies={companies}
        jobs={jobs}
        resumes={resumes}
        masterResume={masterResume}
        activeCompanyId={activeCompanyId}
        activeJobId={activeJobId}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onSelectProfile={() => setView('profile')}
        onSelectKanban={() => setView('kanban')}
        onSelectMaster={() => {
          setView('master');
          if (resumeTab === 'details') setResumeTab('visual');
        }}
        onSelectCompany={handleSelectCompany}
        onSelectJob={handleSelectJob}
        onOpenNewJobModal={handleOpenNewJobModal}
        onDeleteCompany={handleDeleteCompany}
      />

      {/* Right Main Area: Profile Settings, Global Kanban, OR Studio Editor + Live Preview */}
      {view === 'profile' && masterResume ? (
        <ProfileSettingsPage
          data={masterResume.data}
          config={masterResume.config}
          saveStatus={saveStatus}
          sseConnected={sseConnected}
          lastAgentSyncAt={lastAgentSyncAt}
          globalCoverLetters={globalCoverLetters}
          activeGlobalLetter={activeGlobalLetter}
          recommendations={recommendations}
          defaultAttachedRecommendations={resumeAttachments}
          uploadingRecommendation={uploadingRecommendation}
          onDataChange={handleResumeDataChange}
          onConfigChange={handleResumeConfigChange}
          onSelectGlobalLetter={setActiveMasterLetterId}
          onCreateGlobalLetter={() => void handleCreateLetter()}
          onUploadGlobalLetter={(title, md) => void handleUploadGlobalLetter(title, md)}
          onUpdateGlobalLetter={(patch) => {
            if (!activeGlobalLetter) return;
            setLetters((prev) =>
              prev.map((l) => (l.id === activeGlobalLetter.id ? { ...l, ...patch } : l))
            );
            scheduleLetterSave(activeGlobalLetter.id, patch);
          }}
          onDeleteGlobalLetter={(id) => void handleDeleteLetter(id)}
          onUploadRecommendations={(files, autoAttach) =>
            handleUploadRecommendations(
              files,
              autoAttach,
              'resume',
              masterResume.id,
              resumeAttachments
            )
          }
          onUpdateRecommendation={handleUpdateRecommendation}
          onDeleteRecommendation={handleDeleteRecommendation}
          onSetDefaultAttachments={(ids) => handleSetAttachedIds('resume', masterResume.id, ids)}
          onPreviewMaster={() => {
            setView('master');
            setMode('resume');
            setResumeTab('visual');
          }}
          onSeedFromRepo={handleSeedFromRepo}
          onImportJson={handleImportJson}
          onExportJson={handleExportJson}
          unsubmittedJobCount={unsubmittedJobCount}
          submittedJobCount={submittedJobCount}
          applyingDefaultTemplate={applyingDefaultTemplate}
          onApplyDefaultToUnsubmitted={handleApplyDefaultTemplateToUnsubmitted}
        />
      ) : view === 'company' && activeCompany ? (
        <CompanyPage
          company={activeCompany}
          jobs={jobs.filter((j) => j.companyId === activeCompany.id)}
          contacts={contacts.filter((c) => c.companyId === activeCompany.id)}
          onUpdateCompany={(patch) => handleUpdateCompany(activeCompany.id, patch)}
          onDeleteCompany={() => void handleDeleteCompany(activeCompany)}
          onSelectJob={handleSelectJob}
          onAddRole={() => handleOpenNewJobModal(activeCompany.id)}
          onCreateContact={async (draft) => {
            await handleCreateCompanyContact(activeCompany.id, draft);
          }}
          onUpdateContact={handleUpdateContact}
          onDeleteContact={handleDeleteContact}
        />
      ) : view === 'kanban' ? (
        <KanbanBoard
          companies={companies}
          jobs={jobs}
          resumes={resumes}
          masterResume={masterResume}
          onSelectJob={handleSelectJob}
          onChangeStage={handleQuickStageChange}
          onOpenNewJobModal={handleOpenNewJobModal}
        />
      ) : (
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Context Header Bar */}
          <header className="h-14 shrink-0 border-b border-stone-200/90 bg-white px-4 flex items-center justify-between gap-3 relative z-20">
            {/* Left: Master / Role Context Breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              {view === 'role' && activeJob ? (
                <>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-sky-700 truncate">
                        {activeJob.companyName}
                      </span>
                      <span className="text-stone-300">/</span>
                      <span className="text-sm font-semibold text-stone-900 truncate">
                        {activeJob.title}
                      </span>
                      {activeJob.url && (
                        <a
                          href={activeJob.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open original job posting"
                          className="w-6 h-6 rounded inline-flex items-center justify-center text-stone-400 hover:text-sky-700 hover:bg-sky-50 shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                  <select
                    value={activeJob.stage}
                    onChange={(e) =>
                      handleQuickStageChange(activeJob.id, e.target.value as JobStage)
                    }
                    className="h-7 px-2 text-xs font-medium rounded-md border border-stone-200 bg-stone-50 text-stone-700 outline-none focus:border-sky-500 shrink-0"
                  >
                    {JOB_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold text-stone-900 truncate">Master Resume</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200 shrink-0">
                    Base template for new roles
                  </span>
                </div>
              )}
            </div>

            {/* Center: Resume / Cover Letter Switcher */}
            <div className="inline-flex items-center rounded-lg bg-stone-100 p-0.5 border border-stone-200/80 shrink-0">
              <button
                type="button"
                onClick={() => setMode('resume')}
                className={`h-7 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                  mode === 'resume'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => setMode('cover-letter')}
                className={`h-7 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                  mode === 'cover-letter'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                Cover Letter
              </button>
            </div>

            {/* Right: Save Status + Actions + Export PDF */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden xl:flex items-center gap-1.5 text-xs text-stone-500 mr-0.5">
                {saveStatus === 'saving' && (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin text-sky-600" />
                    <span>Saving</span>
                  </>
                )}
                {saveStatus === 'saved' && (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Saved</span>
                  </>
                )}
                {saveStatus === 'dirty' && <span className="text-amber-600">Unsaved</span>}
                {saveStatus === 'error' && <span className="text-red-600">Save failed</span>}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  file.text().then(handleImportJson);
                  e.target.value = '';
                }}
              />

              {view === 'role' && activeJob ? (
                <button
                  type="button"
                  onClick={() =>
                    void handleCreateSnapshot(
                      `v${snapshots.length + 1} · ${new Date().toLocaleDateString()}`
                    )
                  }
                  title="Freeze an immutable snapshot of this role's resume & cover letter"
                  className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 hover:text-stone-900 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-md"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Snapshot</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSeedFromRepo}
                  title="Reload Master Resume from repo resume.json & config.yml"
                  className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-md"
                >
                  <FolderSync className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Import Repo</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload resume.json into current resume"
                className="h-8 w-8 inline-flex items-center justify-center text-stone-600 hover:text-stone-900 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-md"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                disabled={!activeResume}
                title="Download current resume.json"
                className="h-8 w-8 inline-flex items-center justify-center text-stone-600 hover:text-stone-900 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-md disabled:opacity-40"
              >
                <FileJson className="w-3.5 h-3.5" />
              </button>

              <ExportPdfButton
                disabled={!preview.ready || !activeResume}
                exporting={exportingPdf}
                hasCoverLetter={hasCoverLetter}
                resumeAttachmentCount={resumeAttachments.length}
                fullAttachmentCount={fullAttachments.length}
                onExport={(variant) => void handleDownloadPdf(variant)}
              />
            </div>
          </header>

          {/* Split-Pane Editor + Live Typst Preview */}
          <main className="flex-1 flex min-h-0 overflow-hidden">
            {/* Left Editor Pane */}
            <section className="w-[47%] min-w-[370px] max-w-[660px] flex flex-col border-r border-stone-200/90 bg-stone-100/60 min-h-0">
              {/* Master Sync Banner when editing a role whose Master has newer changes */}
              {masterHasUpdates && mode === 'resume' && (
                <div className="px-3.5 py-2 border-b border-amber-200 bg-amber-50 flex items-center justify-between gap-2 text-xs text-amber-900 shrink-0">
                  <span className="truncate">
                    <strong>Master Resume updated</strong> — pull latest bullets into this role?
                  </span>
                  <button
                    type="button"
                    disabled={syncingMaster}
                    onClick={() => void handleSyncFromMaster(true)}
                    className="h-6 px-2.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className={`w-3 h-3 ${syncingMaster ? 'animate-spin' : ''}`} />
                    Pull Updates
                  </button>
                </div>
              )}

              {mode === 'resume' ? (
                <>
                  <div className="h-10 shrink-0 px-2.5 border-b border-stone-200 bg-white flex items-center gap-1 overflow-x-auto">
                    {view === 'role' && (
                      <button
                        type="button"
                        onClick={() => setResumeTab('details')}
                        className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                          effectiveResumeTab === 'details'
                            ? 'bg-stone-900 text-white'
                            : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        Job Details
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setResumeTab('visual')}
                      className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                        effectiveResumeTab === 'visual'
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Visual
                    </button>
                    <button
                      type="button"
                      onClick={() => setResumeTab('json')}
                      className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                        effectiveResumeTab === 'json'
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => setResumeTab('style')}
                      className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                        effectiveResumeTab === 'style'
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <Palette className="w-3.5 h-3.5" />
                      Style
                    </button>
                    <button
                      type="button"
                      onClick={() => setResumeTab('letters')}
                      className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                        effectiveResumeTab === 'letters'
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      Letters
                      {resumeAttachments.length > 0 && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                            effectiveResumeTab === 'letters'
                              ? 'bg-sky-500 text-white'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {resumeAttachments.length}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 overflow-hidden">
                    {view === 'role' && activeJob && activeResume && effectiveResumeTab === 'details' && (
                      <JobDetailsPanel
                        job={activeJob}
                        roleResume={activeResume}
                        masterResume={masterResume}
                        snapshots={snapshots}
                        companyContacts={contacts.filter(
                          (c) => c.companyId === activeJob.companyId
                        )}
                        roleContacts={roleContacts}
                        syncingMaster={syncingMaster}
                        onUpdateJob={(patch) => handleUpdateJob(activeJob.id, patch)}
                        onDeleteJob={() => void handleDeleteJob(activeJob)}
                        onSyncFromMaster={handleSyncFromMaster}
                        onCreateSnapshot={handleCreateSnapshot}
                        onRestoreSnapshot={handleRestoreSnapshot}
                        onDeleteSnapshot={handleDeleteSnapshot}
                        onCreateAndLinkContact={(draft) =>
                          handleCreateAndLinkRoleContact(activeJob, draft)
                        }
                        onUpdateContact={handleUpdateContact}
                        onLinkContact={(contactId, rel) =>
                          handleLinkJobContact(activeJob.id, contactId, rel)
                        }
                        onUnlinkContact={(contactId) =>
                          handleUnlinkJobContact(activeJob.id, contactId)
                        }
                        onOpenCompanyPage={() => handleSelectCompany(activeJob.companyId)}
                      />
                    )}
                    {activeResume && effectiveResumeTab === 'visual' && (
                      <VisualEditor data={activeResume.data} onChange={handleResumeDataChange} />
                    )}
                    {activeResume && effectiveResumeTab === 'json' && (
                      <JsonEditor data={activeResume.data} onChange={handleResumeDataChange} />
                    )}
                    {activeResume && effectiveResumeTab === 'style' && (
                      <StylePanel
                        config={activeResume.config}
                        onChange={handleResumeConfigChange}
                        activeDocMode="resume"
                        isMaster={view === 'master' || activeResume.isMaster}
                        templateLocked={activeJobSubmitted}
                        templateLockedReason={templateLockedReason}
                        unsubmittedJobCount={unsubmittedJobCount}
                        submittedJobCount={submittedJobCount}
                        applyingDefaultTemplate={applyingDefaultTemplate}
                        onApplyDefaultToUnsubmitted={handleApplyDefaultTemplateToUnsubmitted}
                      />
                    )}
                    {activeResume && effectiveResumeTab === 'letters' && (
                      <RecommendationsPanel
                        targetLabel="Resume"
                        library={recommendations}
                        attached={resumeAttachments}
                        uploading={uploadingRecommendation}
                        onUploadFiles={(files, autoAttach) =>
                          handleUploadRecommendations(
                            files,
                            autoAttach,
                            'resume',
                            activeResume.id,
                            resumeAttachments
                          )
                        }
                        onUpdateLetter={handleUpdateRecommendation}
                        onDeleteLetter={handleDeleteRecommendation}
                        onSetAttachedIds={(ids) =>
                          handleSetAttachedIds('resume', activeResume.id, ids)
                        }
                      />
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="h-10 shrink-0 px-3 border-b border-stone-200 bg-white flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setCoverLetterTab('write')}
                      className={`h-7 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                        coverLetterTab === 'write'
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Write Letter
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverLetterTab('style')}
                      className={`h-7 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                        coverLetterTab === 'style'
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <Palette className="w-3.5 h-3.5" />
                      Style
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverLetterTab('letters')}
                      className={`h-7 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                        coverLetterTab === 'letters'
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      Recommendations
                      {coverLetterAttachments.length > 0 && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                            coverLetterTab === 'letters'
                              ? 'bg-sky-500 text-white'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {coverLetterAttachments.length}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 overflow-hidden">
                    {coverLetterTab === 'write' ? (
                      <CoverLetterEditor
                        letters={scopedLetters}
                        activeLetter={activeLetter}
                        onSelect={setActiveMasterLetterId}
                        onCreate={handleCreateLetter}
                        onDelete={handleDeleteLetter}
                        onChange={handleLetterChange}
                      />
                    ) : coverLetterTab === 'style' && activeResume ? (
                      <StylePanel
                        config={activeResume.config}
                        onChange={handleResumeConfigChange}
                        activeDocMode="cover-letter"
                        isMaster={view === 'master' || activeResume.isMaster}
                        templateLocked={activeJobSubmitted}
                        templateLockedReason={templateLockedReason}
                        unsubmittedJobCount={unsubmittedJobCount}
                        submittedJobCount={submittedJobCount}
                        applyingDefaultTemplate={applyingDefaultTemplate}
                        onApplyDefaultToUnsubmitted={handleApplyDefaultTemplateToUnsubmitted}
                      />
                    ) : activeLetter ? (
                      <RecommendationsPanel
                        targetLabel="Cover Letter"
                        library={recommendations}
                        attached={coverLetterAttachments}
                        uploading={uploadingRecommendation}
                        onUploadFiles={(files, autoAttach) =>
                          handleUploadRecommendations(
                            files,
                            autoAttach,
                            'cover_letter',
                            activeLetter.id,
                            coverLetterAttachments
                          )
                        }
                        onUpdateLetter={handleUpdateRecommendation}
                        onDeleteLetter={handleDeleteRecommendation}
                        onSetAttachedIds={(ids) =>
                          handleSetAttachedIds('cover_letter', activeLetter.id, ids)
                        }
                      />
                    ) : (
                      <div className="p-6 text-center text-xs text-stone-500">
                        Create a cover letter first to attach letters of recommendation.
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>

            {/* Right Live Typst Preview + Attached Recommendation Pages */}
            <PreviewPane
              preview={preview}
              mode={mode}
              attachments={activeAttachments}
              templateId={
                activeResume ? getTemplatePack(activeResume.config.template_name).id : undefined
              }
              templateLocked={activeJobSubmitted}
              templateLockedReason={templateLockedReason}
              onSelectTemplate={handleSelectPreviewTemplate}
            />
          </main>
        </div>
      )}

      {/* Create New Company / Job Posting Modal */}
      <NewJobModal
        open={newJobModalOpen}
        companies={companies}
        globalCoverLetters={globalCoverLetters}
        initialCompanyId={newJobInitialCompanyId}
        onClose={() => setNewJobModalOpen(false)}
        onCreate={handleCreateJob}
      />

      {/* Conflict resolution banner when an external/agent edit raced with local typing */}
      {syncConflict && (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[calc(100%-2rem)] rounded-xl bg-amber-50 border border-amber-300 shadow-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-xs text-amber-950">
            <span className="font-semibold">{syncConflict.label}</span> was updated externally while
            you had unsaved edits.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={syncConflict.useServer}
              className="h-7 px-2.5 rounded-md bg-white hover:bg-amber-100 border border-amber-300 text-xs font-medium text-amber-950 transition-colors"
            >
              Use Agent&apos;s Version
            </button>
            <button
              type="button"
              onClick={syncConflict.keepLocal}
              className="h-7 px-2.5 rounded-md bg-amber-700 hover:bg-amber-800 text-xs font-medium text-white transition-colors"
            >
              Keep My Edits
            </button>
          </div>
        </div>
      )}

      {/* Subtle live toast when an MCP agent updates the workspace */}
      {agentSyncToast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3 py-2 rounded-lg bg-stone-900 text-white text-xs font-medium shadow-lg border border-stone-700/80"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{agentSyncToast}</span>
        </div>
      )}
    </div>
  );
}
