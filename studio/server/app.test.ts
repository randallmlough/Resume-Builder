import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createDatabase } from './db/index.js';
import { createApp } from './app.js';
import { seedIfEmpty } from './seed.js';

async function makeSamplePdf(pageCount: number, label: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`${label} — Page ${i + 1}`, { x: 72, y: 700, size: 18, font });
  }
  return doc.save();
}

describe('Resume Studio API (Hono + Drizzle + SQLite)', () => {
  it('seeds starter resume & config and supports full CRUD + clone', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-test-'));
    const { db, sqlite } = createDatabase(':memory:');
    await seedIfEmpty(db, tmpDir);
    const app = createApp(db, { uploadsDir: tmpDir, repoRoot: tmpDir });

    try {
      // Health check
      const healthRes = await app.request('/api/health');
      expect(healthRes.status).toBe(200);

      // Seeded resume list
      const listRes = await app.request('/api/resumes');
      expect(listRes.status).toBe(200);
      const list = await listRes.json();
      expect(list.length).toBe(1);
      expect(list[0].data.name).toBe('Your Name');
      expect(list[0].config.accent_color).toBe('1f79c7');
      expect(list[0].data.experience.length).toBeGreaterThan(0);

      // Clone resume
      const cloneRes = await app.request(`/api/resumes/${list[0].id}/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Staff Engineer — Acme' }),
      });
      expect(cloneRes.status).toBe(201);
      const cloned = await cloneRes.json();
      expect(cloned.title).toBe('Staff Engineer — Acme');
      expect(cloned.id).not.toBe(list[0].id);

      // Update cloned resume
      const updateRes = await app.request(`/api/resumes/${cloned.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Staff Engineer — Updated',
          config: { ...cloned.config, accent_color: '1d3557' },
        }),
      });
      expect(updateRes.status).toBe(200);
      const updated = await updateRes.json();
      expect(updated.title).toBe('Staff Engineer — Updated');
      expect(updated.config.accent_color).toBe('1d3557');

      // Cover letters CRUD
      const clListRes = await app.request('/api/cover-letters');
      expect(clListRes.status).toBe(200);
      const clList = await clListRes.json();
      expect(clList.length).toBe(1);

      const clCreateRes = await app.request('/api/cover-letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId: cloned.id,
          title: 'Acme Cover Letter',
          company: 'Acme Corp',
          bodyMarkdown: 'Hello **Acme**!',
        }),
      });
      expect(clCreateRes.status).toBe(201);
      const createdCl = await clCreateRes.json();
      expect(createdCl.company).toBe('Acme Corp');

      // Delete cloned resume cascades its cover letter
      const delRes = await app.request(`/api/resumes/${cloned.id}`, { method: 'DELETE' });
      expect(delRes.status).toBe(200);

      const clAfterRes = await app.request(`/api/cover-letters?resumeId=${cloned.id}`);
      expect(await clAfterRes.json()).toEqual([]);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('uploads PDF & image recommendation letters, attaches/reorders on resume & cover letter, clones attachments, and cleans up files', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-rec-test-'));
    const { db, sqlite } = createDatabase(':memory:');
    await seedIfEmpty(db, tmpDir);
    const app = createApp(db, { uploadsDir: tmpDir, repoRoot: tmpDir });

    try {
      const [resume] = await (await app.request('/api/resumes')).json();
      const [coverLetter] = await (await app.request('/api/cover-letters')).json();

      // Upload a 2-page PDF recommendation letter
      const pdfBytes = await makeSamplePdf(2, 'Jane Doe Recommendation');
      const form1 = new FormData();
      form1.append(
        'file',
        new File([new Uint8Array(pdfBytes)], 'jane-doe-rec.pdf', { type: 'application/pdf' })
      );
      form1.append('authorName', 'Jane Doe');
      form1.append('authorTitle', 'VP of Engineering');

      const up1 = await app.request('/api/recommendations', { method: 'POST', body: form1 });
      expect(up1.status).toBe(201);
      const rec1 = await up1.json();
      expect(rec1.pageCount).toBe(2);
      expect(rec1.authorName).toBe('Jane Doe');
      expect(rec1.mimeType).toBe('application/pdf');

      // Stream back file bytes
      const fileRes = await app.request(rec1.fileUrl);
      expect(fileRes.status).toBe(200);
      expect(fileRes.headers.get('content-type')).toBe('application/pdf');
      expect((await fileRes.arrayBuffer()).byteLength).toBe(pdfBytes.byteLength);

      // Upload a 1x1 PNG image letter
      const pngBytes = Uint8Array.from(
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64'
        )
      );
      const form2 = new FormData();
      form2.append('file', new File([pngBytes], 'cto-note.png', { type: 'image/png' }));
      form2.append('title', 'CTO Endorsement');

      const up2 = await app.request('/api/recommendations', { method: 'POST', body: form2 });
      expect(up2.status).toBe(201);
      const rec2 = await up2.json();
      expect(rec2.pageCount).toBe(1);
      expect(rec2.title).toBe('CTO Endorsement');

      // Attach both to resume in order [rec2, rec1]
      const setRes = await app.request(`/api/attachments/resume/${resume.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ letterIds: [rec2.id, rec1.id] }),
      });
      expect(setRes.status).toBe(200);
      const attached = await setRes.json();
      expect(attached.map((l: { id: string }) => l.id)).toEqual([rec2.id, rec1.id]);

      // Attach rec1 to cover letter
      const setClRes = await app.request(`/api/attachments/cover_letter/${coverLetter.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ letterIds: [rec1.id] }),
      });
      expect(setClRes.status).toBe(200);
      expect((await setClRes.json()).map((l: { id: string }) => l.id)).toEqual([rec1.id]);

      // Clone resume inherits its attached recommendation letters
      const cloneRes = await app.request(`/api/resumes/${resume.id}/clone`, { method: 'POST' });
      expect(cloneRes.status).toBe(201);
      const cloned = await cloneRes.json();
      const clonedAttachments = await (
        await app.request(`/api/attachments/resume/${cloned.id}`)
      ).json();
      expect(clonedAttachments.map((l: { id: string }) => l.id)).toEqual([rec2.id, rec1.id]);

      // Deleting rec1 removes file on disk and cascades from both resume & cover letter
      const delRec = await app.request(`/api/recommendations/${rec1.id}`, { method: 'DELETE' });
      expect(delRec.status).toBe(200);
      expect(fs.existsSync(path.join(tmpDir, `${rec1.id}.pdf`))).toBe(false);

      const resumeAttAfter = await (
        await app.request(`/api/attachments/resume/${resume.id}`)
      ).json();
      expect(resumeAttAfter.map((l: { id: string }) => l.id)).toEqual([rec2.id]);

      const clAttAfter = await (
        await app.request(`/api/attachments/cover_letter/${coverLetter.id}`)
      ).json();
      expect(clAttAfter).toEqual([]);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('supports multiple job postings per company, per-role resumes/links, Master sync, and frozen snapshots', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-jobs-test-'));
    const { db, sqlite } = createDatabase(':memory:');
    await seedIfEmpty(db, tmpDir);
    const app = createApp(db, { uploadsDir: tmpDir, repoRoot: tmpDir });

    try {
      const [master] = await (await app.request('/api/resumes')).json();
      expect(master.isMaster).toBe(true);

      // Create a global cover letter template with {{company}} and {{role}} placeholders
      const globalClRes = await app.request('/api/cover-letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId: master.id,
          title: 'Frontend Template',
          company: '',
          bodyMarkdown: 'Hello {{company}}! Excited for {{role}}.',
        }),
      });
      const globalCl = await globalClRes.json();

      // Create first role at Stripe (auto-creates Stripe company and interpolates template)
      const createFe = await app.request('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Stripe',
          title: 'Senior Frontend Engineer',
          stage: 'tailoring',
          url: 'https://stripe.com/jobs/frontend',
          location: 'Remote',
          compensation: '$230k',
          description: 'Build Stripe Checkout UI',
          sourceCoverLetterId: globalCl.id,
        }),
      });
      expect(createFe.status).toBe(201);
      const feBundle = await createFe.json();
      expect(feBundle.company.name).toBe('Stripe');
      expect(feBundle.job.url).toBe('https://stripe.com/jobs/frontend');
      expect(feBundle.resume.parentResumeId).toBe(master.id);
      expect(feBundle.resume.isMaster).toBe(false);
      expect(feBundle.coverLetter.company).toBe('Stripe');
      expect(feBundle.coverLetter.bodyMarkdown).toBe(
        'Hello Stripe! Excited for Senior Frontend Engineer.'
      );

      // Create second role at the SAME company (Stripe)
      const createFs = await app.request('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: feBundle.company.id,
          title: 'Staff Full-Stack Engineer',
          stage: 'saved',
          url: 'https://stripe.com/jobs/fullstack',
        }),
      });
      expect(createFs.status).toBe(201);
      const fsBundle = await createFs.json();
      expect(fsBundle.job.companyId).toBe(feBundle.company.id);
      expect(fsBundle.resume.id).not.toBe(feBundle.resume.id);

      // Verify 1 company with 2 distinct postings
      const companiesList = await (await app.request('/api/companies')).json();
      expect(companiesList.length).toBe(1);
      const jobsList = await (await app.request('/api/jobs')).json();
      expect(jobsList.length).toBe(2);

      // Move Frontend role to 'applied' -> auto-populates appliedAt
      const moveRes = await app.request(`/api/jobs/${feBundle.job.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: 'applied' }),
      });
      expect(moveRes.status).toBe(200);
      const movedJob = await moveRes.json();
      expect(movedJob.stage).toBe('applied');
      expect(movedJob.appliedAt).toBeTruthy();

      // Tailor Frontend role's summary + hide Contoso Cloud, then freeze a snapshot
      const tailoredData = {
        ...feBundle.resume.data,
        summary: 'Frontend specialist focused on Stripe Checkout.',
        experience: feBundle.resume.data.experience.map((j: { company: string; hide?: boolean }) =>
          j.company === 'Contoso Cloud' ? { ...j, hide: true } : j
        ),
      };
      await app.request(`/api/resumes/${feBundle.resume.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: tailoredData }),
      });

      const snapRes = await app.request(`/api/jobs/${feBundle.job.id}/snapshots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: 'v1 · Submitted to Stripe' }),
      });
      expect(snapRes.status).toBe(201);
      const snap = await snapRes.json();
      expect(snap.label).toBe('v1 · Submitted to Stripe');

      // Update Master Resume's Northwind Labs bullet, then sync into Frontend role
      const updatedMasterData = {
        ...master.data,
        experience: master.data.experience.map((j: { company: string; positions: { responsibilities: string[] }[] }) =>
          j.company === 'Northwind Labs'
            ? {
                ...j,
                positions: j.positions.map((p, idx) =>
                  idx === 0 ? { ...p, responsibilities: ['Updated from Master!'] } : p
                ),
              }
            : j
        ),
      };
      await app.request(`/api/resumes/${master.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: updatedMasterData }),
      });

      const syncRes = await app.request(`/api/jobs/${feBundle.job.id}/sync-master`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preserveCustomSummary: true }),
      });
      expect(syncRes.status).toBe(200);
      const syncedResume = await syncRes.json();
      // Preserved custom summary & hidden Contoso Cloud while pulling updated Northwind Labs bullet
      expect(syncedResume.data.summary).toBe('Frontend specialist focused on Stripe Checkout.');
      expect(
        syncedResume.data.experience.find((j: { company: string }) => j.company === 'Contoso Cloud').hide
      ).toBe(true);
      expect(
        syncedResume.data.experience.find((j: { company: string }) => j.company === 'Northwind Labs')
          .positions[0].responsibilities[0]
      ).toBe('Updated from Master!');

      // Restore v1 snapshot brings back pre-sync bullet
      const restoreRes = await app.request(
        `/api/jobs/${feBundle.job.id}/snapshots/${snap.id}/restore`,
        { method: 'POST' }
      );
      expect(restoreRes.status).toBe(200);
      const restored = await restoreRes.json();
      expect(
        restored.resume.data.experience.find((j: { company: string }) => j.company === 'Northwind Labs')
          .positions[0].responsibilities[0]
      ).not.toBe('Updated from Master!');

      // Deleting Stripe cleans up both postings and their role resumes, leaving Master intact
      const delComp = await app.request(`/api/companies/${feBundle.company.id}`, {
        method: 'DELETE',
      });
      expect(delComp.status).toBe(200);
      expect(await (await app.request('/api/jobs')).json()).toEqual([]);
      const remainingResumes = await (await app.request('/api/resumes')).json();
      expect(remainingResumes.length).toBe(1);
      expect(remainingResumes[0].id).toBe(master.id);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('manages company contacts and links hiring managers / decision makers to roles', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-contacts-test-'));
    const { db, sqlite } = createDatabase(':memory:');
    await seedIfEmpty(db, tmpDir);
    const app = createApp(db, { uploadsDir: tmpDir, repoRoot: tmpDir });

    try {
      const feBundle = await (
        await app.request('/api/jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ companyName: 'Anthropic', title: 'Frontend Engineer' }),
        })
      ).json();
      const fsBundle = await (
        await app.request('/api/jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyId: feBundle.company.id,
            title: 'Full-Stack Engineer',
          }),
        })
      ).json();

      // Create company contacts with role in company + social profiles
      const c1Res = await app.request('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: feBundle.company.id,
          name: 'Sarah Chen',
          title: 'VP of Engineering',
          email: 'sarah@anthropic.com',
          linkedin: 'linkedin.com/in/sarahchen',
          github: 'github.com/sarahchen',
          twitter: '@sarahchen',
          website: 'https://sarahchen.dev',
          notes: 'Decision maker for Product Engineering',
        }),
      });
      expect(c1Res.status).toBe(201);
      const sarah = await c1Res.json();
      expect(sarah.title).toBe('VP of Engineering');
      expect(sarah.twitter).toBe('@sarahchen');

      // Link Sarah as Hiring Manager on Frontend role and Decision Maker on Full-Stack role
      const linkFe = await app.request(`/api/jobs/${feBundle.job.id}/contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: sarah.id, relationship: 'hiring_manager' }),
      });
      expect(linkFe.status).toBe(201);
      const feContacts = await linkFe.json();
      expect(feContacts.length).toBe(1);
      expect(feContacts[0].relationship).toBe('hiring_manager');

      const linkFs = await app.request(`/api/jobs/${fsBundle.job.id}/contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId: sarah.id, relationship: 'decision_maker' }),
      });
      expect(linkFs.status).toBe(201);
      expect((await linkFs.json())[0].relationship).toBe('decision_maker');

      // Verify job listing reflects contactCount
      const jobsList = await (await app.request('/api/jobs')).json();
      expect(jobsList.every((j: { contactCount: number }) => j.contactCount === 1)).toBe(true);

      // Unlinking from Frontend role keeps Sarah in Anthropic's company contacts
      const unlinkFe = await app.request(`/api/jobs/${feBundle.job.id}/contacts/${sarah.id}`, {
        method: 'DELETE',
      });
      expect(unlinkFe.status).toBe(200);
      expect(await unlinkFe.json()).toEqual([]);
      expect(
        (await (await app.request(`/api/contacts?companyId=${feBundle.company.id}`)).json()).length
      ).toBe(1);

      // Deleting Sarah cascades out of Full-Stack role
      const delContact = await app.request(`/api/contacts/${sarah.id}`, { method: 'DELETE' });
      expect(delContact.status).toBe(200);
      expect(await (await app.request(`/api/jobs/${fsBundle.job.id}/contacts`)).json()).toEqual([]);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('inherits active default template on new jobs, applies default only to unsubmitted jobs, and locks submitted templates', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-templates-test-'));
    const { db, sqlite } = createDatabase(':memory:');
    await seedIfEmpty(db, tmpDir);
    const app = createApp(db, { uploadsDir: tmpDir, repoRoot: tmpDir });

    try {
      const [master] = await (await app.request('/api/resumes')).json();

      // Create an unsubmitted job (tailoring) and a submitted job (applied) while Classic is default
      const unsubmittedRes = await app.request('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Figma',
          title: 'Backend Engineer',
          stage: 'tailoring',
        }),
      });
      expect(unsubmittedRes.status).toBe(201);
      const unsubmittedBundle = await unsubmittedRes.json();

      const submittedRes = await app.request('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Vercel',
          title: 'Platform Engineer',
          stage: 'applied',
        }),
      });
      expect(submittedRes.status).toBe(201);
      const submittedBundle = await submittedRes.json();

      // A tailoring job that already has appliedAt set is also considered submitted
      const appliedAtTailoringRes = await app.request('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Datadog',
          title: 'Systems Engineer',
          stage: 'tailoring',
        }),
      });
      const appliedAtBundle = await appliedAtTailoringRes.json();
      await app.request(`/api/jobs/${appliedAtBundle.job.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appliedAt: '2026-12-01T10:00:00.000Z' }),
      });

      // Customize Master's ats-modern formatting, then switch Master default to ats-modern and apply to unsubmitted jobs
      await app.request(`/api/resumes/${master.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            ...master.config,
            template_styles: {
              'ats-modern': {
                resume: { list: { itemSpacing: 7.5 } },
                coverLetter: { body: { fontSize: 11 } },
              },
            },
          },
        }),
      });

      const applyRes = await app.request('/api/resumes/apply-default-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: 'ats-modern' }),
      });
      expect(applyRes.status).toBe(200);
      const applyPayload = await applyRes.json();
      expect(applyPayload.templateId).toBe('ats-modern');
      expect(applyPayload.masterResume.config.template_name).toBe('ats-modern');
      expect(applyPayload.masterResume.config.cover_letter_template_name).toBe(
        'ats-modern-cover-letter'
      );
      expect(applyPayload.updatedCount).toBe(1);
      expect(applyPayload.skippedSubmittedCount).toBe(2);

      // Verify unsubmitted job updated (including Master's ats-modern formatting) while both submitted jobs kept single-column
      const updatedUnsubmitted = await (
        await app.request(`/api/resumes/${unsubmittedBundle.resume.id}`)
      ).json();
      expect(updatedUnsubmitted.config.template_name).toBe('ats-modern');
      expect(updatedUnsubmitted.config.cover_letter_template_name).toBe(
        'ats-modern-cover-letter'
      );
      expect(updatedUnsubmitted.config.template_styles['ats-modern']?.resume?.list?.itemSpacing).toBe(
        7.5
      );
      expect(
        updatedUnsubmitted.config.template_styles['ats-modern']?.coverLetter?.body?.fontSize
      ).toBe(11);

      const unchangedSubmitted = await (
        await app.request(`/api/resumes/${submittedBundle.resume.id}`)
      ).json();
      expect(unchangedSubmitted.config.template_name).toBe('single-column');

      const unchangedAppliedAt = await (
        await app.request(`/api/resumes/${appliedAtBundle.resume.id}`)
      ).json();
      expect(unchangedAppliedAt.config.template_name).toBe('single-column');

      // Direct PUT changing template on submitted job is rejected with 400
      const blockedPut = await app.request(`/api/resumes/${submittedBundle.resume.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            ...unchangedSubmitted.config,
            template_name: 'ats-modern',
            cover_letter_template_name: 'ats-modern-cover-letter',
          },
        }),
      });
      expect(blockedPut.status).toBe(400);

      // Non-template config updates on submitted job still succeed
      const allowedPut = await app.request(`/api/resumes/${submittedBundle.resume.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: { ...unchangedSubmitted.config, accent_color: '334155' },
        }),
      });
      expect(allowedPut.status).toBe(200);

      // New jobs created after switching Master default automatically inherit ats-modern
      const newJobRes = await app.request('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Cloudflare',
          title: 'Distributed Systems Engineer',
          stage: 'saved',
        }),
      });
      expect(newJobRes.status).toBe(201);
      const newJobBundle = await newJobRes.json();
      expect(newJobBundle.resume.config.template_name).toBe('ats-modern');
      expect(newJobBundle.resume.config.cover_letter_template_name).toBe(
        'ats-modern-cover-letter'
      );
      expect(master.id).toBe(applyPayload.masterResume.id);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
