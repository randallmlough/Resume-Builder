import crypto from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import {
  ContactRelationshipSchema,
  JobStageSchema,
  ResumeConfigSchema,
  ResumeDataSchema,
  type ContactRelationship,
} from '../../shared/schema.js';
import { computeResumeDiffs, pullUpdatesFromMaster } from '../../shared/resumeDiff.js';
import { isJobSubmitted } from '../../shared/templates.js';
import { withTransaction, type StudioDb } from '../db/index.js';
import {
  companies,
  contacts,
  coverLetters,
  documentAttachments,
  jobPostingContacts,
  jobPostings,
  recommendationLetters,
  resumes,
  resumeSnapshots,
  type ResumeRow,
} from '../db/schema.js';
import type { StudioResource } from '../events.js';
import { applyResumePatches, ResumePatchOpSchema } from './resumePatch.js';

export interface StudioMcpOptions {
  onChange?: (resource: StudioResource, id?: string) => void | Promise<void>;
}

function jsonText(payload: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
  };
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: 'text' as const, text: message }],
  };
}

export function createStudioMcpServer(db: StudioDb, options: StudioMcpOptions = {}): McpServer {
  const notify = async (resource: StudioResource, id?: string) => {
    try {
      await options.onChange?.(resource, id);
    } catch {
      // ignore notification transport errors
    }
  };

  async function findMasterResume(): Promise<ResumeRow | undefined> {
    const [master] = await db.select().from(resumes).where(eq(resumes.isMaster, 1));
    if (master) return master;
    const all = await db.select().from(resumes).orderBy(asc(resumes.createdAt));
    return all[0];
  }

  async function createAutoSnapshot(jobId: string, label: string) {
    const [job] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
    if (!job) return null;
    const [roleResume] = await db.select().from(resumes).where(eq(resumes.id, job.resumeId));
    if (!roleResume) return null;

    let coverTitle = '';
    let coverCompany = '';
    let coverMarkdown = '';
    let coverAttLinks: { letterId: string }[] = [];
    if (job.coverLetterId) {
      const [cl] = await db
        .select()
        .from(coverLetters)
        .where(eq(coverLetters.id, job.coverLetterId));
      if (cl) {
        coverTitle = cl.title;
        coverCompany = cl.company;
        coverMarkdown = cl.bodyMarkdown;
      }
      coverAttLinks = await db
        .select({ letterId: documentAttachments.letterId })
        .from(documentAttachments)
        .where(
          and(
            eq(documentAttachments.targetType, 'cover_letter'),
            eq(documentAttachments.targetId, job.coverLetterId)
          )
        )
        .orderBy(asc(documentAttachments.position));
    }

    const attLinks = await db
      .select()
      .from(documentAttachments)
      .where(
        and(
          eq(documentAttachments.targetType, 'resume'),
          eq(documentAttachments.targetId, job.resumeId)
        )
      )
      .orderBy(asc(documentAttachments.position));

    const snapId = crypto.randomUUID();
    const now = new Date().toISOString();
    await db.insert(resumeSnapshots).values({
      id: snapId,
      jobPostingId: jobId,
      label,
      dataJson: roleResume.dataJson,
      configJson: roleResume.configJson,
      coverLetterTitle: coverTitle,
      coverLetterCompany: coverCompany,
      coverLetterMarkdown: coverMarkdown,
      attachedLetterIdsJson: JSON.stringify(attLinks.map((a) => a.letterId)),
      coverLetterAttachedLetterIdsJson: JSON.stringify(coverAttLinks.map((a) => a.letterId)),
      createdAt: now,
    });
    return { id: snapId, label, createdAt: now };
  }

  async function buildPipelineOverview() {
    const [allCompanies, allJobs, allResumes, allCovers, allRecs, allContacts] = await Promise.all([
      db.select().from(companies).orderBy(asc(companies.name)),
      db.select().from(jobPostings).orderBy(desc(jobPostings.updatedAt)),
      db.select().from(resumes),
      db.select().from(coverLetters).orderBy(desc(coverLetters.updatedAt)),
      db.select().from(recommendationLetters).orderBy(desc(recommendationLetters.createdAt)),
      db.select().from(contacts).orderBy(asc(contacts.name)),
    ]);

    const master = allResumes.find((r) => r.isMaster) ?? allResumes[0];
    const companyMap = new Map(allCompanies.map((c) => [c.id, c.name]));

    const byStage: Record<string, unknown[]> = {
      saved: [],
      tailoring: [],
      applied: [],
      interviewing: [],
      offer: [],
      archived: [],
    };

    for (const job of allJobs) {
      const stage = JobStageSchema.catch('tailoring').parse(job.stage);
      byStage[stage].push({
        id: job.id,
        companyId: job.companyId,
        companyName: companyMap.get(job.companyId) ?? 'Unknown',
        title: job.title,
        stage,
        url: job.url,
        location: job.location,
        compensation: job.compensation,
        resumeId: job.resumeId,
        coverLetterId: job.coverLetterId,
        appliedAt: job.appliedAt,
        updatedAt: job.updatedAt,
      });
    }

    const globalCoverLetters = master
      ? allCovers
          .filter((c) => c.resumeId === master.id)
          .map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt }))
      : [];

    return {
      masterResumeId: master?.id ?? null,
      counts: {
        companies: allCompanies.length,
        jobs: allJobs.length,
        contacts: allContacts.length,
        recommendationLetters: allRecs.length,
      },
      companies: allCompanies.map((c) => ({
        id: c.id,
        name: c.name,
        website: c.website,
        jobCount: allJobs.filter((j) => j.companyId === c.id).length,
        contactCount: allContacts.filter((ct) => ct.companyId === c.id).length,
      })),
      pipelineByStage: byStage,
      globalCoverLetters,
      recommendationLetters: allRecs.map((r) => ({
        id: r.id,
        title: r.title,
        authorName: r.authorName,
        authorTitle: r.authorTitle,
        pageCount: r.pageCount,
        mimeType: r.mimeType,
      })),
    };
  }

  async function buildMasterProfile() {
    const master = await findMasterResume();
    if (!master) return null;

    const [globalCovers, recs, masterAttachments] = await Promise.all([
      db
        .select()
        .from(coverLetters)
        .where(eq(coverLetters.resumeId, master.id))
        .orderBy(desc(coverLetters.updatedAt)),
      db.select().from(recommendationLetters).orderBy(desc(recommendationLetters.createdAt)),
      db
        .select()
        .from(documentAttachments)
        .where(
          and(
            eq(documentAttachments.targetType, 'resume'),
            eq(documentAttachments.targetId, master.id)
          )
        )
        .orderBy(asc(documentAttachments.position)),
    ]);

    return {
      resumeId: master.id,
      title: master.title,
      updatedAt: master.updatedAt,
      data: ResumeDataSchema.parse(JSON.parse(master.dataJson)),
      config: ResumeConfigSchema.parse(JSON.parse(master.configJson)),
      defaultAttachedLetterIds: masterAttachments.map((a) => a.letterId),
      globalCoverLetters: globalCovers.map((c) => ({
        id: c.id,
        title: c.title,
        bodyMarkdown: c.bodyMarkdown,
        updatedAt: c.updatedAt,
      })),
      recommendationLetters: recs.map((r) => ({
        id: r.id,
        title: r.title,
        authorName: r.authorName,
        authorTitle: r.authorTitle,
        pageCount: r.pageCount,
      })),
    };
  }

  const server = new McpServer({
    name: 'resume-studio',
    version: '1.0.0',
  });

  // ── MCP Resources ─────────────────────────────────────────────────────────
  server.registerResource(
    'master_profile',
    'studio://master-profile',
    {
      title: 'Master Profile & Career Source of Truth',
      description: 'Canonical Master Resume data, default style config, global cover letters, and recommendation letters.',
      mimeType: 'application/json',
    },
    async () => ({
      contents: [
        {
          uri: 'studio://master-profile',
          mimeType: 'application/json',
          text: JSON.stringify(await buildMasterProfile(), null, 2),
        },
      ],
    })
  );

  server.registerResource(
    'pipeline_overview',
    'studio://pipeline',
    {
      title: 'Global Job Pipeline Overview',
      description: 'All companies, job postings grouped by Kanban stage, counts, and recommendation letter library.',
      mimeType: 'application/json',
    },
    async () => ({
      contents: [
        {
          uri: 'studio://pipeline',
          mimeType: 'application/json',
          text: JSON.stringify(await buildPipelineOverview(), null, 2),
        },
      ],
    })
  );

  // ── MCP Prompts ───────────────────────────────────────────────────────────
  server.registerPrompt(
    'tailor_for_job',
    {
      title: 'Tailor Resume & Cover Letter for a Job Posting',
      description: 'Guides the agent to inspect a job posting and Master profile, make surgical resume edits, and draft a targeted cover letter.',
      argsSchema: {
        jobId: z.string().describe('ID of the job posting to tailor for'),
      },
    },
    async ({ jobId }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Tailor my resume and cover letter for job posting "${jobId}":
1. Call get_job_context(jobId="${jobId}") to review the job description, current tailored resume, diffs vs Master, and contacts.
2. Identify the highest-signal skills, projects, and experience bullets matching the job requirements.
3. Use patch_resume with surgical operations (set_summary, toggle_visibility, update_bullet, reorder_section, add_skills) rather than rewriting everything. Do NOT invent experience or metrics that aren't grounded in the Master profile.
4. Draft a concise, specific cover letter using update_cover_letter.
5. Summarize the exact changes made and note any auto-created backup snapshot (created automatically when editing role documents).`,
          },
        },
      ],
    })
  );

  // ── Discovery & Context Tools (Read-Only) ─────────────────────────────────
  server.registerTool(
    'get_pipeline_overview',
    {
      title: 'Get Pipeline Overview',
      description:
        'Returns all companies, all job postings grouped by Kanban stage, Master resume ID, global cover letters, and recommendation letters.',
      annotations: { readOnlyHint: true },
    },
    async () => jsonText(await buildPipelineOverview())
  );

  server.registerTool(
    'get_master_profile',
    {
      title: 'Get Master Profile',
      description:
        'Returns the canonical Master Resume (source of truth), default style config, global cover letter templates, and recommendation letters library.',
      annotations: { readOnlyHint: true },
    },
    async () => {
      const profile = await buildMasterProfile();
      if (!profile) return errorResult('No Master resume found.');
      return jsonText(profile);
    }
  );

  server.registerTool(
    'get_job_context',
    {
      title: 'Get Job Posting Context',
      description:
        'Returns everything for a specific job posting: role details/JD/URL/stage, company info, tailored resume, diffs vs Master, cover letter, linked role contacts, company contacts directory, attached recommendations, and snapshots.',
      inputSchema: {
        jobId: z.string().min(1).describe('Job posting ID'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ jobId }) => {
      const [job] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
      if (!job) return errorResult(`Job posting not found: ${jobId}`);

      const [company] = await db.select().from(companies).where(eq(companies.id, job.companyId));
      const [roleResume] = await db.select().from(resumes).where(eq(resumes.id, job.resumeId));
      const master = await findMasterResume();
      const [coverLetter] = job.coverLetterId
        ? await db.select().from(coverLetters).where(eq(coverLetters.id, job.coverLetterId))
        : [undefined];

      const [companyContacts, roleContactLinks, snaps, attLinks, coverAttLinks, allRecs] =
        await Promise.all([
          db
            .select()
            .from(contacts)
            .where(eq(contacts.companyId, job.companyId))
            .orderBy(asc(contacts.name)),
          db.select().from(jobPostingContacts).where(eq(jobPostingContacts.jobPostingId, job.id)),
          db
            .select()
            .from(resumeSnapshots)
            .where(eq(resumeSnapshots.jobPostingId, job.id))
            .orderBy(desc(resumeSnapshots.createdAt)),
          db
            .select()
            .from(documentAttachments)
            .where(
              and(
                eq(documentAttachments.targetType, 'resume'),
                eq(documentAttachments.targetId, job.resumeId)
              )
            )
            .orderBy(asc(documentAttachments.position)),
          job.coverLetterId
            ? db
                .select()
                .from(documentAttachments)
                .where(
                  and(
                    eq(documentAttachments.targetType, 'cover_letter'),
                    eq(documentAttachments.targetId, job.coverLetterId)
                  )
                )
                .orderBy(asc(documentAttachments.position))
            : Promise.resolve([]),
          db.select().from(recommendationLetters),
        ]);

      const roleData = roleResume ? ResumeDataSchema.parse(JSON.parse(roleResume.dataJson)) : null;
      const roleConfig = roleResume
        ? ResumeConfigSchema.parse(JSON.parse(roleResume.configJson))
        : null;
      const masterData = master ? ResumeDataSchema.parse(JSON.parse(master.dataJson)) : null;
      const masterConfig = master ? ResumeConfigSchema.parse(JSON.parse(master.configJson)) : null;

      const diffsVsMaster =
        masterData && masterConfig && roleData && roleConfig
          ? computeResumeDiffs(masterData, masterConfig, roleData, roleConfig)
          : [];

      // Resolve ALL linked role contacts (including cross-company recruiters/referrals)
      const linkedContactIds = roleContactLinks.map((l) => l.contactId);
      const linkedContactRows =
        linkedContactIds.length > 0
          ? await db.select().from(contacts).where(inArray(contacts.id, linkedContactIds))
          : [];
      const contactsById = new Map(linkedContactRows.map((c) => [c.id, c]));
      const roleContacts = roleContactLinks
        .map((l) => {
          const c = contactsById.get(l.contactId);
          return c ? { ...c, relationship: l.relationship } : null;
        })
        .filter(Boolean);

      const recsById = new Map(allRecs.map((r) => [r.id, r]));
      const mapAttached = (links: typeof attLinks) =>
        links
          .map((a) => recsById.get(a.letterId))
          .filter(Boolean)
          .map((r) => ({
            id: r!.id,
            title: r!.title,
            authorName: r!.authorName,
            pageCount: r!.pageCount,
          }));

      const attachedRecommendations = mapAttached(attLinks);
      const coverLetterAttachedRecommendations = mapAttached(coverAttLinks);

      return jsonText({
        job,
        company,
        resume: roleResume
          ? {
              id: roleResume.id,
              title: roleResume.title,
              baseSyncedAt: roleResume.baseSyncedAt,
              updatedAt: roleResume.updatedAt,
              data: roleData,
              config: roleConfig,
            }
          : null,
        diffsVsMaster,
        coverLetter: coverLetter ?? null,
        roleContacts,
        companyContacts,
        attachedRecommendations,
        coverLetterAttachedRecommendations,
        snapshots: snaps.map((s) => ({ id: s.id, label: s.label, createdAt: s.createdAt })),
      });
    }
  );

  server.registerTool(
    'get_resume',
    {
      title: 'Get Resume',
      description: 'Returns a resume by ID, or the Master Resume if resumeId is omitted.',
      inputSchema: {
        resumeId: z.string().optional().describe('Resume ID (defaults to Master Resume)'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ resumeId }) => {
      const row = resumeId
        ? (await db.select().from(resumes).where(eq(resumes.id, resumeId)))[0]
        : await findMasterResume();
      if (!row) return errorResult('Resume not found.');
      return jsonText({
        id: row.id,
        title: row.title,
        isMaster: Boolean(row.isMaster),
        parentResumeId: row.parentResumeId,
        baseSyncedAt: row.baseSyncedAt,
        updatedAt: row.updatedAt,
        data: ResumeDataSchema.parse(JSON.parse(row.dataJson)),
        config: ResumeConfigSchema.parse(JSON.parse(row.configJson)),
      });
    }
  );

  // ── Companies ─────────────────────────────────────────────────────────────
  server.registerTool(
    'create_company',
    {
      title: 'Create Company',
      description:
        'Creates a company in the pipeline (or returns an existing case-insensitive match if already present).',
      inputSchema: {
        name: z.string().min(1).describe('Company name'),
        website: z.string().optional().default('').describe('Company website URL'),
        notes: z.string().optional().default('').describe('Company research notes'),
      },
      annotations: { idempotentHint: true },
    },
    async ({ name, website, notes }) => {
      const cleanName = name.trim();
      if (!cleanName) return errorResult('Company name cannot be empty.');
      const result = await withTransaction(db, async () => {
        const all = await db.select().from(companies);
        const existing = all.find((c) => c.name.trim().toLowerCase() === cleanName.toLowerCase());
        if (existing) {
          return { created: false, company: existing };
        }
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        await db.insert(companies).values({
          id,
          name: cleanName,
          website: website.trim(),
          notes,
          createdAt: now,
          updatedAt: now,
        });
        const [created] = await db.select().from(companies).where(eq(companies.id, id));
        return { created: true, company: created };
      });
      if (result.created) await notify('companies', result.company.id);
      return jsonText(result);
    }
  );

  server.registerTool(
    'update_company',
    {
      title: 'Update Company',
      description: 'Updates a company name, website, or research notes.',
      inputSchema: {
        companyId: z.string().min(1),
        name: z.string().min(1).optional(),
        website: z.string().optional(),
        notes: z.string().optional(),
      },
    },
    async ({ companyId, name, website, notes }) => {
      const outcome = await withTransaction(db, async () => {
        const [existing] = await db.select().from(companies).where(eq(companies.id, companyId));
        if (!existing) return { error: `Company not found: ${companyId}` as const };
        const patch: Partial<typeof companies.$inferInsert> = {
          updatedAt: new Date().toISOString(),
        };
        if (name !== undefined) {
          const cleanName = name.trim();
          if (!cleanName) return { error: 'Company name cannot be empty.' as const };
          patch.name = cleanName;
        }
        if (website !== undefined) patch.website = website.trim();
        if (notes !== undefined) patch.notes = notes;
        await db.update(companies).set(patch).where(eq(companies.id, companyId));
        const [updated] = await db.select().from(companies).where(eq(companies.id, companyId));
        return { updated };
      });
      if ('error' in outcome && outcome.error) return errorResult(outcome.error);
      await notify('companies', companyId);
      return jsonText(outcome.updated);
    }
  );

  // ── Job Postings ──────────────────────────────────────────────────────────
  server.registerTool(
    'create_job_posting',
    {
      title: 'Create Job Posting',
      description:
        'Creates a role posting under an existing or new company, automatically forks the Master Resume, inherits default recommendation letters, and creates a linked Cover Letter (interpolating {{company}} and {{role}}).',
      inputSchema: {
        companyId: z.string().optional().describe('Existing company ID (optional if companyName is given)'),
        companyName: z.string().optional().describe('Company name (reuses existing match or creates new company)'),
        title: z.string().min(1).describe('Role title (e.g., Staff Frontend Engineer)'),
        stage: JobStageSchema.optional().default('tailoring'),
        url: z.string().optional().default('').describe('URL to the job posting'),
        location: z.string().optional().default(''),
        compensation: z.string().optional().default(''),
        description: z.string().optional().default('').describe('Job description or key requirements'),
        notes: z.string().optional().default('').describe('Internal notes / referral / interview log'),
        sourceCoverLetterId: z
          .string()
          .optional()
          .describe('Optional Global Cover Letter ID to use as template'),
      },
    },
    async (input) => {
      const roleTitle = input.title.trim();
      if (!roleTitle) return errorResult('Job title cannot be empty.');
      if (!input.companyId && !input.companyName?.trim()) {
        return errorResult('Provide either companyId or companyName.');
      }

      const outcome = await withTransaction(db, async () => {
        // Validate prerequisites BEFORE mutating anything
        const master = await findMasterResume();
        if (!master) return { error: 'No Master resume found to fork from.' as const };

        let sourceCover: typeof coverLetters.$inferSelect | undefined;
        if (input.sourceCoverLetterId !== undefined) {
          const [found] = await db
            .select()
            .from(coverLetters)
            .where(eq(coverLetters.id, input.sourceCoverLetterId));
          if (!found) {
            return { error: `Cover letter template not found: ${input.sourceCoverLetterId}` as const };
          }
          if (found.resumeId !== master.id) {
            return {
              error: `Cover letter ${input.sourceCoverLetterId} is not a Global Cover Letter template (belongs to a role resume).` as const,
            };
          }
          sourceCover = found;
        } else {
          const [latestGlobal] = await db
            .select()
            .from(coverLetters)
            .where(eq(coverLetters.resumeId, master.id))
            .orderBy(desc(coverLetters.updatedAt));
          sourceCover = latestGlobal;
        }

        const now = new Date().toISOString();
        let companyId = input.companyId;
        let companyName = input.companyName?.trim() ?? '';

        if (companyId) {
          const [comp] = await db.select().from(companies).where(eq(companies.id, companyId));
          if (!comp) return { error: `Company not found: ${companyId}` as const };
          companyName = comp.name;
        } else {
          const allComps = await db.select().from(companies);
          const match = allComps.find(
            (c) => c.name.trim().toLowerCase() === companyName.toLowerCase()
          );
          if (match) {
            companyId = match.id;
            companyName = match.name;
          } else {
            companyId = crypto.randomUUID();
            await db.insert(companies).values({
              id: companyId,
              name: companyName,
              website: '',
              notes: '',
              createdAt: now,
              updatedAt: now,
            });
          }
        }

        const roleResumeId = crypto.randomUUID();
        await db.insert(resumes).values({
          id: roleResumeId,
          title: `${companyName} — ${roleTitle}`,
          dataJson: master.dataJson,
          configJson: master.configJson,
          isMaster: 0,
          parentResumeId: master.id,
          baseSyncedAt: master.updatedAt,
          createdAt: now,
          updatedAt: now,
        });

        // Copy default Master resume attachments
        const srcAtts = await db
          .select()
          .from(documentAttachments)
          .where(
            and(
              eq(documentAttachments.targetType, 'resume'),
              eq(documentAttachments.targetId, master.id)
            )
          )
          .orderBy(asc(documentAttachments.position));
        for (const att of srcAtts) {
          await db.insert(documentAttachments).values({
            id: crypto.randomUUID(),
            targetType: 'resume',
            targetId: roleResumeId,
            letterId: att.letterId,
            position: att.position,
            createdAt: now,
          });
        }

        const masterData = ResumeDataSchema.parse(JSON.parse(master.dataJson));
        let templateBody = `Dear ${companyName} Hiring Team,\n\nI am excited to apply for the **${roleTitle}** role at **${companyName}**.\n\nBest regards,\n\n${masterData.name || 'Your Name'}`;

        if (sourceCover && sourceCover.bodyMarkdown.trim()) {
          templateBody = sourceCover.bodyMarkdown
            .replace(/\{\{\s*company\s*\}\}/gi, companyName)
            .replace(/\{\{\s*role\s*\}\}/gi, roleTitle);
        }

        const coverLetterId = crypto.randomUUID();
        await db.insert(coverLetters).values({
          id: coverLetterId,
          resumeId: roleResumeId,
          title: `${companyName} — ${roleTitle}`,
          company: companyName,
          bodyMarkdown: templateBody,
          createdAt: now,
          updatedAt: now,
        });

        // Copy cover-letter template attachments when a template cover letter was used
        if (sourceCover) {
          const srcCoverAtts = await db
            .select()
            .from(documentAttachments)
            .where(
              and(
                eq(documentAttachments.targetType, 'cover_letter'),
                eq(documentAttachments.targetId, sourceCover.id)
              )
            )
            .orderBy(asc(documentAttachments.position));
          for (const att of srcCoverAtts) {
            await db.insert(documentAttachments).values({
              id: crypto.randomUUID(),
              targetType: 'cover_letter',
              targetId: coverLetterId,
              letterId: att.letterId,
              position: att.position,
              createdAt: now,
            });
          }
        }

        const jobId = crypto.randomUUID();
        await db.insert(jobPostings).values({
          id: jobId,
          companyId,
          title: roleTitle,
          stage: input.stage,
          url: input.url.trim(),
          location: input.location.trim(),
          compensation: input.compensation.trim(),
          description: input.description,
          notes: input.notes,
          appliedAt: input.stage === 'applied' ? now : null,
          resumeId: roleResumeId,
          coverLetterId,
          createdAt: now,
          updatedAt: now,
        });

        return {
          result: {
            jobId,
            companyId,
            companyName,
            title: roleTitle,
            stage: input.stage,
            resumeId: roleResumeId,
            coverLetterId,
          },
        };
      });

      if ('error' in outcome && outcome.error) return errorResult(outcome.error);
      await notify('jobs', outcome.result.jobId);
      return jsonText(outcome.result);
    }
  );

  server.registerTool(
    'update_job_posting',
    {
      title: 'Update Job Posting',
      description:
        'Updates a job posting title, Kanban stage (saved, tailoring, applied, interviewing, offer, archived), URL, location, compensation, job description, or notes.',
      inputSchema: {
        jobId: z.string().min(1),
        title: z.string().min(1).optional(),
        stage: JobStageSchema.optional(),
        url: z.string().optional(),
        location: z.string().optional(),
        compensation: z.string().optional(),
        description: z.string().optional(),
        notes: z.string().optional(),
      },
    },
    async ({ jobId, ...patch }) => {
      const outcome = await withTransaction(db, async () => {
        const [existing] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
        if (!existing) return { error: `Job posting not found: ${jobId}` as const };

        const now = new Date().toISOString();
        const updates: Partial<typeof jobPostings.$inferInsert> = { updatedAt: now };
        if (patch.title !== undefined) {
          const cleanTitle = patch.title.trim();
          if (!cleanTitle) return { error: 'Job title cannot be empty.' as const };
          updates.title = cleanTitle;
        }
        if (patch.stage !== undefined) {
          updates.stage = patch.stage;
          if (patch.stage === 'applied' && !existing.appliedAt) {
            updates.appliedAt = now;
          }
        }
        if (patch.url !== undefined) updates.url = patch.url.trim();
        if (patch.location !== undefined) updates.location = patch.location.trim();
        if (patch.compensation !== undefined) updates.compensation = patch.compensation.trim();
        if (patch.description !== undefined) updates.description = patch.description;
        if (patch.notes !== undefined) updates.notes = patch.notes;

        await db.update(jobPostings).set(updates).where(eq(jobPostings.id, jobId));
        const [updated] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
        return { updated };
      });
      if ('error' in outcome && outcome.error) return errorResult(outcome.error);
      await notify('jobs', jobId);
      return jsonText(outcome.updated);
    }
  );

  server.registerTool(
    'delete_job_posting',
    {
      title: 'Delete Job Posting',
      description: 'Deletes a job posting and its role-specific resume, cover letter, and snapshots.',
      inputSchema: {
        jobId: z.string().min(1),
      },
      annotations: { destructiveHint: true },
    },
    async ({ jobId }) => {
      const outcome = await withTransaction(db, async () => {
        const [existing] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
        if (!existing) return { error: `Job posting not found: ${jobId}` as const };

        if (existing.coverLetterId) {
          await db
            .delete(documentAttachments)
            .where(
              and(
                eq(documentAttachments.targetType, 'cover_letter'),
                eq(documentAttachments.targetId, existing.coverLetterId)
              )
            );
        }
        await db
          .delete(documentAttachments)
          .where(
            and(
              eq(documentAttachments.targetType, 'resume'),
              eq(documentAttachments.targetId, existing.resumeId)
            )
          );
        await db.delete(jobPostings).where(eq(jobPostings.id, jobId));

        const [roleResume] = await db.select().from(resumes).where(eq(resumes.id, existing.resumeId));
        if (roleResume && !roleResume.isMaster) {
          await db.delete(resumes).where(eq(resumes.id, existing.resumeId));
        }
        return { deleted: true };
      });
      if ('error' in outcome && outcome.error) return errorResult(outcome.error);
      await notify('jobs', jobId);
      return jsonText({ deleted: true, jobId });
    }
  );

  // ── Surgical Resume Editing & Versioning ──────────────────────────────────
  server.registerTool(
    'patch_resume',
    {
      title: 'Patch Resume (Surgical Edit)',
      description:
        'Applies one or more surgical edits to a role resume (pass jobId) or a specific resumeId without rewriting the entire JSON. Automatically creates a backup snapshot on role resumes before editing so changes are safely reversible.',
      inputSchema: {
        jobId: z.string().optional().describe('Target job posting ID (edits that role’s tailored resume)'),
        resumeId: z.string().optional().describe('Target resume ID directly (use Master ID to edit Master)'),
        operations: z
          .array(ResumePatchOpSchema)
          .min(1)
          .describe('Ordered list of surgical operations to apply'),
        autoSnapshot: z
          .boolean()
          .optional()
          .default(true)
          .describe('Auto-freeze a backup snapshot before mutating a role resume (default: true)'),
      },
    },
    async ({ jobId, resumeId, operations, autoSnapshot }) => {
      if (jobId && resumeId) {
        return errorResult('Provide either jobId or resumeId, not both.');
      }
      if (!jobId && !resumeId) {
        return errorResult('Provide either jobId or resumeId.');
      }

      const outcome = await withTransaction(db, async () => {
        let targetResumeId = resumeId;
        let targetJobId = jobId;

        if (jobId) {
          const [job] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
          if (!job) return { error: `Job posting not found: ${jobId}` as const };
          targetResumeId = job.resumeId;
        } else if (resumeId) {
          const [linkedJob] = await db
            .select()
            .from(jobPostings)
            .where(eq(jobPostings.resumeId, resumeId));
          if (linkedJob) targetJobId = linkedJob.id;
        }

        const [row] = await db.select().from(resumes).where(eq(resumes.id, targetResumeId!));
        if (!row) return { error: `Resume not found: ${targetResumeId}` as const };

        const currentData = ResumeDataSchema.parse(JSON.parse(row.dataJson));
        const currentConfig = ResumeConfigSchema.parse(JSON.parse(row.configJson));

        let patched: ReturnType<typeof applyResumePatches>;
        try {
          patched = applyResumePatches(currentData, currentConfig, operations);
        } catch (err) {
          return { error: err instanceof Error ? err.message : String(err) };
        }

        if (!row.isMaster) {
          const templateChanged =
            patched.config.template_name !== currentConfig.template_name ||
            patched.config.cover_letter_template_name !==
              currentConfig.cover_letter_template_name;
          if (templateChanged) {
            const linkedJobs = await db
              .select()
              .from(jobPostings)
              .where(eq(jobPostings.resumeId, row.id));
            if (linkedJobs.some((job) => isJobSubmitted(job))) {
              return {
                error: 'Template cannot be changed after an application has been submitted.',
              };
            }
          }
        }

        let backupSnapshot: { id: string; label: string; createdAt: string } | null = null;
        if (autoSnapshot && targetJobId) {
          backupSnapshot = await createAutoSnapshot(
            targetJobId,
            `Auto-backup before agent edit (${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })})`
          );
        }

        const now = new Date().toISOString();
        await db
          .update(resumes)
          .set({
            dataJson: JSON.stringify(patched.data),
            configJson: JSON.stringify(patched.config),
            updatedAt: now,
          })
          .where(eq(resumes.id, row.id));

        return {
          result: {
            resumeId: row.id,
            jobId: targetJobId ?? null,
            applied: patched.applied,
            backupSnapshot,
            updatedAt: now,
          },
        };
      });

      if ('error' in outcome) return errorResult(outcome.error ?? 'Unknown error');
      await notify('resumes', outcome.result.resumeId);
      if (outcome.result.backupSnapshot && outcome.result.jobId) {
        await notify('snapshots', outcome.result.jobId);
      }
      return jsonText(outcome.result);
    }
  );

  server.registerTool(
    'sync_job_from_master',
    {
      title: 'Sync Job Resume from Master',
      description:
        'Pulls updated career bullets & entries from Master Resume into a role posting while preserving its custom summary and visibility (hide) overrides.',
      inputSchema: {
        jobId: z.string().min(1),
        preserveCustomSummary: z.boolean().optional().default(true),
      },
    },
    async ({ jobId, preserveCustomSummary }) => {
      const outcome = await withTransaction(db, async () => {
        const [job] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
        if (!job) return { error: `Job posting not found: ${jobId}` as const };

        const master = await findMasterResume();
        const [roleResume] = await db.select().from(resumes).where(eq(resumes.id, job.resumeId));
        if (!master || !roleResume) return { error: 'Master or role resume not found.' as const };

        await createAutoSnapshot(jobId, 'Auto-backup before Master sync');

        const merged = pullUpdatesFromMaster(
          ResumeDataSchema.parse(JSON.parse(master.dataJson)),
          ResumeDataSchema.parse(JSON.parse(roleResume.dataJson)),
          preserveCustomSummary
        );
        const now = new Date().toISOString();
        await db
          .update(resumes)
          .set({
            dataJson: JSON.stringify(merged),
            parentResumeId: master.id,
            baseSyncedAt: master.updatedAt,
            updatedAt: now,
          })
          .where(eq(resumes.id, roleResume.id));

        return {
          result: {
            synced: true,
            jobId,
            resumeId: roleResume.id,
            baseSyncedAt: master.updatedAt,
          },
        };
      });

      if ('error' in outcome) return errorResult(outcome.error ?? 'Unknown error');
      await notify('resumes', outcome.result.resumeId);
      await notify('snapshots', jobId);
      return jsonText(outcome.result);
    }
  );

  server.registerTool(
    'freeze_job_snapshot',
    {
      title: 'Freeze Job Submission Snapshot',
      description:
        'Freezes an immutable snapshot of a job posting’s current tailored resume, style config, cover letter, and attached recommendations.',
      inputSchema: {
        jobId: z.string().min(1),
        label: z.string().min(1).describe('Snapshot label (e.g., "v1 · Submitted via Greenhouse")'),
      },
    },
    async ({ jobId, label }) => {
      const snap = await withTransaction(db, () => createAutoSnapshot(jobId, label.trim()));
      if (!snap) return errorResult(`Job posting not found: ${jobId}`);
      await notify('snapshots', jobId);
      return jsonText(snap);
    }
  );

  // ── Cover Letters ─────────────────────────────────────────────────────────
  server.registerTool(
    'update_cover_letter',
    {
      title: 'Update Cover Letter',
      description:
        'Updates a role’s cover letter (by jobId) or a specific coverLetterId using clean Markdown (headings, **bold**, *italic*, bullets, links). Auto-snapshots the role before editing.',
      inputSchema: {
        jobId: z.string().optional().describe('Job posting ID (updates that role’s cover letter)'),
        coverLetterId: z.string().optional().describe('Specific cover letter ID'),
        title: z.string().min(1).optional(),
        company: z.string().optional(),
        bodyMarkdown: z.string().describe('Full cover letter body in Markdown'),
        autoSnapshot: z.boolean().optional().default(true),
      },
    },
    async ({ jobId, coverLetterId, title, company, bodyMarkdown, autoSnapshot }) => {
      if (jobId && coverLetterId) {
        return errorResult('Provide either jobId or coverLetterId, not both.');
      }
      if (!jobId && !coverLetterId) {
        return errorResult('Provide either jobId or coverLetterId.');
      }

      const outcome = await withTransaction(db, async () => {
        let targetClId = coverLetterId;
        let targetJobId = jobId;

        if (jobId) {
          const [job] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
          if (!job) return { error: `Job posting not found: ${jobId}` as const };
          if (!job.coverLetterId) {
            return { error: `Job posting ${jobId} has no linked cover letter.` as const };
          }
          targetClId = job.coverLetterId;
        } else if (targetClId) {
          const [linkedJob] = await db
            .select()
            .from(jobPostings)
            .where(eq(jobPostings.coverLetterId, targetClId));
          if (linkedJob) targetJobId = linkedJob.id;
        }

        const [existing] = await db
          .select()
          .from(coverLetters)
          .where(eq(coverLetters.id, targetClId!));
        if (!existing) return { error: `Cover letter not found: ${targetClId}` as const };

        let backupSnapshot: { id: string; label: string; createdAt: string } | null = null;
        if (autoSnapshot && targetJobId) {
          backupSnapshot = await createAutoSnapshot(
            targetJobId,
            'Auto-backup before cover letter edit'
          );
        }

        const now = new Date().toISOString();
        const updates: Partial<typeof coverLetters.$inferInsert> = {
          bodyMarkdown,
          updatedAt: now,
        };
        if (title !== undefined) updates.title = title.trim();
        if (company !== undefined) updates.company = company.trim();

        await db.update(coverLetters).set(updates).where(eq(coverLetters.id, existing.id));
        const [updated] = await db
          .select()
          .from(coverLetters)
          .where(eq(coverLetters.id, existing.id));
        return { updated, backupSnapshot, targetJobId };
      });

      if ('error' in outcome && outcome.error) return errorResult(outcome.error);
      await notify('cover_letters', outcome.updated.id);
      if (outcome.backupSnapshot && outcome.targetJobId) {
        await notify('snapshots', outcome.targetJobId);
      }
      return jsonText({ ...outcome.updated, backupSnapshot: outcome.backupSnapshot });
    }
  );

  // ── Contacts CRM ──────────────────────────────────────────────────────────
  server.registerTool(
    'list_contacts',
    {
      title: 'List Contacts',
      description: 'Lists saved company contacts (optionally filtered by companyId).',
      inputSchema: {
        companyId: z.string().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ companyId }) => {
      const rows = companyId
        ? await db.select().from(contacts).where(eq(contacts.companyId, companyId)).orderBy(asc(contacts.name))
        : await db.select().from(contacts).orderBy(asc(contacts.name));
      return jsonText(rows);
    }
  );

  server.registerTool(
    'upsert_company_contact',
    {
      title: 'Create or Update Company Contact',
      description:
        'Creates a new contact at a company (or updates an existing contact if contactId is provided), including role in the company, email, phone, LinkedIn, GitHub, X/Twitter, website, and notes. Optionally links the contact to a job posting as hiring_manager, decision_maker, recruiter, referral, interviewer, or other.',
      inputSchema: {
        contactId: z.string().optional().describe('Provide to update an existing contact'),
        companyId: z.string().optional().describe('Required when creating a new contact (unless jobId is given)'),
        jobId: z
          .string()
          .optional()
          .describe('Optional job posting ID to link this contact to immediately'),
        relationship: ContactRelationshipSchema.optional()
          .default('hiring_manager')
          .describe('Relationship to jobId when linking'),
        name: z
          .string()
          .min(1)
          .optional()
          .describe('Contact full name (required when creating; optional when updating)'),
        title: z.string().optional().describe('Contact’s role/title in the company'),
        email: z.string().optional(),
        phone: z.string().optional(),
        linkedin: z.string().optional(),
        github: z.string().optional(),
        twitter: z.string().optional(),
        website: z.string().optional(),
        notes: z.string().optional(),
      },
    },
    async (input) => {
      const outcome = await withTransaction(db, async () => {
        const now = new Date().toISOString();
        let resolvedCompanyId = input.companyId;

        // Validate jobId BEFORE creating or modifying any contact
        if (input.jobId) {
          const [job] = await db.select().from(jobPostings).where(eq(jobPostings.id, input.jobId));
          if (!job) return { error: `Job posting not found: ${input.jobId}` as const };
          if (!resolvedCompanyId) resolvedCompanyId = job.companyId;
        }

        let contactId = input.contactId;
        if (contactId) {
          const [existing] = await db.select().from(contacts).where(eq(contacts.id, contactId));
          if (!existing) return { error: `Contact not found: ${contactId}` as const };
          await db
            .update(contacts)
            .set({
              name: input.name !== undefined ? input.name.trim() : existing.name,
              title: input.title !== undefined ? input.title.trim() : existing.title,
              email: input.email !== undefined ? input.email.trim() : existing.email,
              phone: input.phone !== undefined ? input.phone.trim() : existing.phone,
              linkedin: input.linkedin !== undefined ? input.linkedin.trim() : existing.linkedin,
              github: input.github !== undefined ? input.github.trim() : existing.github,
              twitter: input.twitter !== undefined ? input.twitter.trim() : existing.twitter,
              website: input.website !== undefined ? input.website.trim() : existing.website,
              notes: input.notes !== undefined ? input.notes : existing.notes,
              updatedAt: now,
            })
            .where(eq(contacts.id, contactId));
        } else {
          if (!input.name?.trim()) {
            return { error: 'Provide name when creating a contact.' as const };
          }
          if (!resolvedCompanyId) {
            return { error: 'Provide companyId (or jobId) when creating a contact.' as const };
          }
          const [comp] = await db
            .select()
            .from(companies)
            .where(eq(companies.id, resolvedCompanyId));
          if (!comp) return { error: `Company not found: ${resolvedCompanyId}` as const };

          contactId = crypto.randomUUID();
          await db.insert(contacts).values({
            id: contactId,
            companyId: resolvedCompanyId,
            name: input.name.trim(),
            title: (input.title ?? '').trim(),
            email: (input.email ?? '').trim(),
            phone: (input.phone ?? '').trim(),
            linkedin: (input.linkedin ?? '').trim(),
            github: (input.github ?? '').trim(),
            twitter: (input.twitter ?? '').trim(),
            website: (input.website ?? '').trim(),
            notes: input.notes ?? '',
            createdAt: now,
            updatedAt: now,
          });
        }

        let linkedRelationship: ContactRelationship | null = null;
        if (input.jobId) {
          const [existingLink] = await db
            .select()
            .from(jobPostingContacts)
            .where(
              and(
                eq(jobPostingContacts.jobPostingId, input.jobId),
                eq(jobPostingContacts.contactId, contactId)
              )
            );
          if (existingLink) {
            await db
              .update(jobPostingContacts)
              .set({ relationship: input.relationship })
              .where(eq(jobPostingContacts.id, existingLink.id));
          } else {
            await db.insert(jobPostingContacts).values({
              id: crypto.randomUUID(),
              jobPostingId: input.jobId,
              contactId,
              relationship: input.relationship,
              createdAt: now,
            });
          }
          linkedRelationship = input.relationship;
        }

        const [saved] = await db.select().from(contacts).where(eq(contacts.id, contactId));
        return { saved, linkedRelationship };
      });

      if ('error' in outcome && outcome.error) return errorResult(outcome.error);
      await notify('contacts', outcome.saved.id);
      if (input.jobId) await notify('jobs', input.jobId);
      return jsonText({
        contact: outcome.saved,
        linkedJobId: input.jobId ?? null,
        relationship: outcome.linkedRelationship,
      });
    }
  );

  server.registerTool(
    'link_role_contact',
    {
      title: 'Link or Unlink Role Contact',
      description:
        'Links an existing company contact to a job posting with a relationship (hiring_manager, decision_maker, recruiter, referral, interviewer, other), or unlinks them when unlink=true.',
      inputSchema: {
        jobId: z.string().min(1),
        contactId: z.string().min(1),
        relationship: ContactRelationshipSchema.optional().default('hiring_manager'),
        unlink: z.boolean().optional().default(false),
      },
    },
    async ({ jobId, contactId, relationship, unlink }) => {
      const outcome = await withTransaction(db, async () => {
        const [job] = await db.select().from(jobPostings).where(eq(jobPostings.id, jobId));
        if (!job) return { error: `Job posting not found: ${jobId}` as const };

        if (unlink) {
          await db
            .delete(jobPostingContacts)
            .where(
              and(
                eq(jobPostingContacts.jobPostingId, jobId),
                eq(jobPostingContacts.contactId, contactId)
              )
            );
          return { result: { unlinked: true, jobId, contactId } };
        }

        const [contact] = await db.select().from(contacts).where(eq(contacts.id, contactId));
        if (!contact) return { error: `Contact not found: ${contactId}` as const };

        const [existing] = await db
          .select()
          .from(jobPostingContacts)
          .where(
            and(
              eq(jobPostingContacts.jobPostingId, jobId),
              eq(jobPostingContacts.contactId, contactId)
            )
          );
        if (existing) {
          await db
            .update(jobPostingContacts)
            .set({ relationship })
            .where(eq(jobPostingContacts.id, existing.id));
        } else {
          await db.insert(jobPostingContacts).values({
            id: crypto.randomUUID(),
            jobPostingId: jobId,
            contactId,
            relationship,
            createdAt: new Date().toISOString(),
          });
        }

        return { result: { linked: true, jobId, contactId, relationship } };
      });

      if ('error' in outcome && outcome.error) return errorResult(outcome.error);
      await notify('contacts', contactId);
      return jsonText(outcome.result);
    }
  );

  // ── Recommendation Letter Attachments ─────────────────────────────────────
  server.registerTool(
    'set_document_attachments',
    {
      title: 'Set Attached Recommendation Letters',
      description:
        'Sets the ordered list of recommendation letter IDs attached to a resume or cover letter (appended during PDF export).',
      inputSchema: {
        targetType: z.enum(['resume', 'cover_letter']),
        targetId: z.string().min(1),
        letterIds: z.array(z.string().min(1)),
      },
    },
    async ({ targetType, targetId, letterIds }) => {
      const outcome = await withTransaction(db, async () => {
        // Validate target document exists BEFORE clearing any existing attachments
        if (targetType === 'resume') {
          const [doc] = await db.select().from(resumes).where(eq(resumes.id, targetId));
          if (!doc) return { error: `Resume not found: ${targetId}` as const };
        } else {
          const [doc] = await db.select().from(coverLetters).where(eq(coverLetters.id, targetId));
          if (!doc) return { error: `Cover letter not found: ${targetId}` as const };
        }

        const uniqueRequested = Array.from(new Set(letterIds));
        if (uniqueRequested.length > 0) {
          const allLetters = await db
            .select({ id: recommendationLetters.id })
            .from(recommendationLetters);
          const validIds = new Set(allLetters.map((l) => l.id));
          const unknown = uniqueRequested.filter((id) => !validIds.has(id));
          if (unknown.length > 0) {
            return {
              error: `Unknown recommendation letter ID(s): ${unknown.join(', ')}` as const,
            };
          }
        }

        await db
          .delete(documentAttachments)
          .where(
            and(
              eq(documentAttachments.targetType, targetType),
              eq(documentAttachments.targetId, targetId)
            )
          );

        const now = new Date().toISOString();
        for (let i = 0; i < uniqueRequested.length; i++) {
          await db.insert(documentAttachments).values({
            id: crypto.randomUUID(),
            targetType,
            targetId,
            letterId: uniqueRequested[i],
            position: i,
            createdAt: now,
          });
        }

        return { attachedLetterIds: uniqueRequested };
      });

      if ('error' in outcome && outcome.error) return errorResult(outcome.error);
      await notify('attachments', targetId);
      return jsonText({ targetType, targetId, attachedLetterIds: outcome.attachedLetterIds });
    }
  );

  return server;
}
