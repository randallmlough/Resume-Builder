import type {
  AttachmentTargetType,
  CompanyContactRecord,
  CompanyRecord,
  ContactRelationship,
  CoverLetterRecord,
  JobPostingRecord,
  JobStage,
  RecommendationLetterRecord,
  ResumeConfig,
  ResumeData,
  ResumeRecord,
  ResumeSnapshotRecord,
  RoleContactRecord,
} from '@shared/schema';
import type { TemplatePackId } from '@shared/templates';

export class ApiConflictError<T = unknown> extends Error {
  readonly status = 409;
  readonly current: T;

  constructor(message: string, current: T) {
    super(message);
    this.name = 'ApiConflictError';
    this.current = current;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (res.status === 409) {
      try {
        const parsed = JSON.parse(text) as { error?: string; current?: unknown };
        if (parsed && 'current' in parsed) {
          throw new ApiConflictError(parsed.error ?? 'Conflict', parsed.current);
        }
      } catch (err) {
        if (err instanceof ApiConflictError) throw err;
      }
    }
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // ── Resumes ───────────────────────────────────────────────────────────────
  listResumes: () => request<ResumeRecord[]>('/api/resumes'),

  createResume: (input: { title: string; data: ResumeData; config?: ResumeConfig }) =>
    request<ResumeRecord>('/api/resumes', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateResume: (
    id: string,
    input: {
      title?: string;
      data?: ResumeData;
      config?: ResumeConfig;
      expectedUpdatedAt?: string;
    }
  ) =>
    request<ResumeRecord>(`/api/resumes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  setMasterResume: (id: string) =>
    request<ResumeRecord>(`/api/resumes/${id}/set-master`, {
      method: 'POST',
    }),

  cloneResume: (id: string, title?: string) =>
    request<ResumeRecord>(`/api/resumes/${id}/clone`, {
      method: 'POST',
      body: JSON.stringify(title ? { title } : {}),
    }),

  deleteResume: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/resumes/${id}`, {
      method: 'DELETE',
    }),

  seedFromRepo: () =>
    request<ResumeRecord>('/api/seed-from-repo', {
      method: 'POST',
    }),

  applyDefaultTemplateToUnsubmitted: (templateId?: TemplatePackId) =>
    request<{
      templateId: TemplatePackId;
      masterResume: ResumeRecord;
      updatedCount: number;
      skippedSubmittedCount: number;
      updatedResumes: ResumeRecord[];
    }>('/api/resumes/apply-default-template', {
      method: 'POST',
      body: JSON.stringify(templateId ? { templateId } : {}),
    }),

  // ── Companies & Job Postings ──────────────────────────────────────────────
  listCompanies: () => request<CompanyRecord[]>('/api/companies'),

  createCompany: (input: { name: string; website?: string; notes?: string }) =>
    request<CompanyRecord>('/api/companies', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateCompany: (
    id: string,
    input: { name?: string; website?: string; notes?: string; expectedUpdatedAt?: string }
  ) =>
    request<CompanyRecord>(`/api/companies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deleteCompany: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/companies/${id}`, {
      method: 'DELETE',
    }),

  listJobs: (companyId?: string) =>
    request<JobPostingRecord[]>(
      companyId ? `/api/jobs?companyId=${encodeURIComponent(companyId)}` : '/api/jobs'
    ),

  createJob: (input: {
    companyId?: string;
    companyName?: string;
    title: string;
    stage?: JobStage;
    url?: string;
    location?: string;
    compensation?: string;
    description?: string;
    notes?: string;
    sourceResumeId?: string;
    sourceCoverLetterId?: string;
  }) =>
    request<{
      job: JobPostingRecord;
      company: CompanyRecord;
      resume: ResumeRecord;
      coverLetter: CoverLetterRecord;
    }>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateJob: (
    id: string,
    input: {
      companyId?: string;
      title?: string;
      stage?: JobStage;
      url?: string;
      location?: string;
      compensation?: string;
      description?: string;
      notes?: string;
      appliedAt?: string | null;
      expectedUpdatedAt?: string;
    }
  ) =>
    request<JobPostingRecord>(`/api/jobs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deleteJob: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/jobs/${id}`, {
      method: 'DELETE',
    }),

  syncJobFromMaster: (jobId: string, preserveCustomSummary = true) =>
    request<ResumeRecord>(`/api/jobs/${jobId}/sync-master`, {
      method: 'POST',
      body: JSON.stringify({ preserveCustomSummary }),
    }),

  listSnapshots: (jobId: string) =>
    request<ResumeSnapshotRecord[]>(`/api/jobs/${jobId}/snapshots`),

  createSnapshot: (jobId: string, label: string) =>
    request<ResumeSnapshotRecord>(`/api/jobs/${jobId}/snapshots`, {
      method: 'POST',
      body: JSON.stringify({ label }),
    }),

  restoreSnapshot: (jobId: string, snapshotId: string) =>
    request<{ resume: ResumeRecord; coverLetter: CoverLetterRecord | null }>(
      `/api/jobs/${jobId}/snapshots/${snapshotId}/restore`,
      { method: 'POST' }
    ),

  deleteSnapshot: (jobId: string, snapshotId: string) =>
    request<{ deleted: boolean; id: string }>(`/api/jobs/${jobId}/snapshots/${snapshotId}`, {
      method: 'DELETE',
    }),

  // ── Contacts & Role Contacts ──────────────────────────────────────────────
  listContacts: (companyId?: string) =>
    request<CompanyContactRecord[]>(
      companyId ? `/api/contacts?companyId=${encodeURIComponent(companyId)}` : '/api/contacts'
    ),

  createContact: (input: {
    companyId: string;
    name: string;
    title?: string;
    email?: string;
    phone?: string;
    linkedin?: string;
    github?: string;
    twitter?: string;
    website?: string;
    notes?: string;
  }) =>
    request<CompanyContactRecord>('/api/contacts', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateContact: (
    id: string,
    input: {
      name?: string;
      title?: string;
      email?: string;
      phone?: string;
      linkedin?: string;
      github?: string;
      twitter?: string;
      website?: string;
      notes?: string;
    }
  ) =>
    request<CompanyContactRecord>(`/api/contacts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deleteContact: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/contacts/${id}`, {
      method: 'DELETE',
    }),

  listJobContacts: (jobId: string) =>
    request<RoleContactRecord[]>(`/api/jobs/${jobId}/contacts`),

  linkJobContact: (jobId: string, contactId: string, relationship: ContactRelationship) =>
    request<RoleContactRecord[]>(`/api/jobs/${jobId}/contacts`, {
      method: 'POST',
      body: JSON.stringify({ contactId, relationship }),
    }),

  unlinkJobContact: (jobId: string, contactId: string) =>
    request<RoleContactRecord[]>(`/api/jobs/${jobId}/contacts/${contactId}`, {
      method: 'DELETE',
    }),

  // ── Cover Letters ─────────────────────────────────────────────────────────
  listCoverLetters: (resumeId?: string) =>
    request<CoverLetterRecord[]>(
      resumeId ? `/api/cover-letters?resumeId=${encodeURIComponent(resumeId)}` : '/api/cover-letters'
    ),

  createCoverLetter: (input: {
    resumeId: string;
    title: string;
    company?: string;
    bodyMarkdown: string;
  }) =>
    request<CoverLetterRecord>('/api/cover-letters', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateCoverLetter: (
    id: string,
    input: {
      resumeId?: string;
      title?: string;
      company?: string;
      bodyMarkdown?: string;
      expectedUpdatedAt?: string;
    }
  ) =>
    request<CoverLetterRecord>(`/api/cover-letters/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deleteCoverLetter: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/cover-letters/${id}`, {
      method: 'DELETE',
    }),

  // ── Letters of Recommendation & Attachments ───────────────────────────────
  listRecommendations: () => request<RecommendationLetterRecord[]>('/api/recommendations'),

  uploadRecommendation: async (
    file: File,
    meta?: { title?: string; authorName?: string; authorTitle?: string }
  ): Promise<RecommendationLetterRecord> => {
    const form = new FormData();
    form.append('file', file);
    if (meta?.title) form.append('title', meta.title);
    if (meta?.authorName) form.append('authorName', meta.authorName);
    if (meta?.authorTitle) form.append('authorTitle', meta.authorTitle);

    const res = await fetch('/api/recommendations', {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Upload failed (${res.status}): ${text || res.statusText}`);
    }
    return res.json() as Promise<RecommendationLetterRecord>;
  },

  updateRecommendation: (
    id: string,
    input: { title?: string; authorName?: string; authorTitle?: string }
  ) =>
    request<RecommendationLetterRecord>(`/api/recommendations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deleteRecommendation: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/recommendations/${id}`, {
      method: 'DELETE',
    }),

  listAttachments: (targetType: AttachmentTargetType, targetId: string) =>
    request<RecommendationLetterRecord[]>(
      `/api/attachments/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}`
    ),

  setAttachments: (
    targetType: AttachmentTargetType,
    targetId: string,
    letterIds: string[]
  ) =>
    request<RecommendationLetterRecord[]>(
      `/api/attachments/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ letterIds }),
      }
    ),
};
