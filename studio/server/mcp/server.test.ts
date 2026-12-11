import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createDatabase } from '../db/index.js';
import { StudioEventBus, type StudioChangeEvent } from '../events.js';
import { seedIfEmpty } from '../seed.js';

type JsonRpcResponse = {
  jsonrpc: '2.0';
  id: number;
  result?: any;
  error?: { code: number; message: string };
};

let rpcId = 1;

async function mcpCall(
  app: ReturnType<typeof createApp>,
  method: string,
  params?: Record<string, unknown>
): Promise<JsonRpcResponse> {
  const res = await app.request('/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: rpcId++,
      method,
      params: params ?? {},
    }),
  });
  expect(res.status).toBe(200);
  return (await res.json()) as JsonRpcResponse;
}

function parseToolJson(resp: JsonRpcResponse): any {
  expect(resp.error).toBeUndefined();
  expect(resp.result?.isError).not.toBe(true);
  const text = resp.result?.content?.[0]?.text;
  expect(typeof text).toBe('string');
  return JSON.parse(text);
}

describe('Resume Studio MCP Server (Streamable HTTP /mcp)', () => {
  it('supports initialize, tools/list, resources, prompts, full agentic CRUD + auto-snapshots, and SSE event bus', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-mcp-test-'));
    const { db, sqlite } = createDatabase(':memory:');
    await seedIfEmpty(db, tmpDir);

    const eventBus = new StudioEventBus();
    const events: StudioChangeEvent[] = [];
    const unsub = eventBus.subscribe((ev) => events.push(ev));

    const app = createApp(db, { uploadsDir: tmpDir, repoRoot: tmpDir, eventBus });

    try {
      // 1. Initialize handshake
      const init = await mcpCall(app, 'initialize', {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'vitest-mcp-client', version: '1.0.0' },
      });
      expect(init.error).toBeUndefined();
      expect(init.result?.serverInfo?.name).toBe('resume-studio');

      // 2. Discover all 17 tools
      const listed = await mcpCall(app, 'tools/list');
      expect(listed.error).toBeUndefined();
      const toolNames = (listed.result?.tools ?? []).map((t: any) => t.name);
      expect(toolNames).toHaveLength(17);
      expect(toolNames).toEqual(
        expect.arrayContaining([
          'get_pipeline_overview',
          'get_master_profile',
          'get_job_context',
          'get_resume',
          'create_company',
          'update_company',
          'create_job_posting',
          'update_job_posting',
          'delete_job_posting',
          'patch_resume',
          'sync_job_from_master',
          'freeze_job_snapshot',
          'update_cover_letter',
          'list_contacts',
          'upsert_company_contact',
          'link_role_contact',
          'set_document_attachments',
        ])
      );

      // 3. Read MCP resources
      const masterRes = await mcpCall(app, 'resources/read', {
        uri: 'studio://master-profile',
      });
      expect(masterRes.error).toBeUndefined();
      const masterPayload = JSON.parse(masterRes.result.contents[0].text);
      expect(masterPayload.data.name).toBe('Your Name');

      // 4. Create company & role posting via MCP
      const companyResult = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'create_company',
          arguments: {
            name: 'Linear',
            website: 'https://linear.app',
            location: 'Remote',
            notes: 'High craft product engineering team',
          },
        })
      );
      expect(companyResult.created).toBe(true);
      expect(companyResult.company.name).toBe('Linear');

      const jobResult = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'create_job_posting',
          arguments: {
            companyId: companyResult.company.id,
            title: 'Staff Frontend Engineer',
            stage: 'saved',
            url: 'https://linear.app/careers/staff-fe',
            location: 'Remote (US)',
            compensation: '$230k - $260k + equity',
            description: 'Build ultra-fast local-first React & TypeScript interfaces.',
          },
        })
      );
      const jobId: string = jobResult.jobId;
      const roleResumeId: string = jobResult.resumeId;
      const roleCoverLetterId: string = jobResult.coverLetterId;
      expect(jobId).toBeTruthy();
      expect(roleResumeId).toBeTruthy();
      expect(roleCoverLetterId).toBeTruthy();

      // 5. Surgically patch role resume (autoSnapshot defaults to true)
      const patchResult = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'patch_resume',
          arguments: {
            resumeId: roleResumeId,
            operations: [
              {
                op: 'set_summary',
                summary: 'Staff frontend engineer specializing in local-first TypeScript apps.',
              },
              {
                op: 'add_skills',
                category: 'Frontend',
                names: ['Local-First Sync', 'WebAssembly'],
              },
              {
                op: 'update_config',
                accent_color: '5e6ad2',
              },
            ],
          },
        })
      );
      expect(patchResult.backupSnapshot?.id).toBeTruthy();
      expect(patchResult.applied).toHaveLength(3);

      // 6. Upsert company contact & link directly to role as hiring_manager
      const contactResult = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'upsert_company_contact',
          arguments: {
            companyId: companyResult.company.id,
            name: 'Alex Rivera',
            title: 'VP of Engineering',
            email: 'alex@linear.app',
            linkedin: 'https://linkedin.com/in/alexrivera',
            jobId,
            relationship: 'hiring_manager',
          },
        })
      );
      expect(contactResult.contact.name).toBe('Alex Rivera');
      expect(contactResult.relationship).toBe('hiring_manager');

      // Partial update of existing contact must preserve omitted fields (name, email, linkedin)
      const updatedContactResult = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'upsert_company_contact',
          arguments: {
            contactId: contactResult.contact.id,
            title: 'SVP of Engineering',
          },
        })
      );
      expect(updatedContactResult.contact.name).toBe('Alex Rivera');
      expect(updatedContactResult.contact.title).toBe('SVP of Engineering');
      expect(updatedContactResult.contact.email).toBe('alex@linear.app');
      expect(updatedContactResult.contact.linkedin).toBe('https://linkedin.com/in/alexrivera');

      // Update relationship to decision_maker
      const relinkResult = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'link_role_contact',
          arguments: {
            jobId,
            contactId: contactResult.contact.id,
            relationship: 'decision_maker',
          },
        })
      );
      expect(relinkResult.linked).toBe(true);
      expect(relinkResult.relationship).toBe('decision_maker');

      // 7. Update cover letter (also auto-snapshots by default)
      const clResult = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'update_cover_letter',
          arguments: {
            coverLetterId: roleCoverLetterId,
            title: 'Linear — Staff Frontend Engineer',
            bodyMarkdown: 'Dear Alex,\n\nI admire Linear’s craft and speed.',
          },
        })
      );
      expect(clResult.backupSnapshot?.id).toBeTruthy();
      expect(clResult.bodyMarkdown).toContain('Dear Alex');

      // 8. Fetch complete job context & verify all pieces
      const ctx = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'get_job_context',
          arguments: { jobId },
        })
      );
      expect(ctx.company.name).toBe('Linear');
      expect(ctx.job.title).toBe('Staff Frontend Engineer');
      expect(ctx.resume.data.summary).toContain('local-first TypeScript');
      expect(ctx.resume.config.accent_color).toBe('5e6ad2');
      expect(ctx.coverLetter.bodyMarkdown).toContain('Dear Alex');
      expect(ctx.roleContacts).toHaveLength(1);
      expect(ctx.roleContacts[0].relationship).toBe('decision_maker');
      expect(ctx.snapshots.length).toBeGreaterThanOrEqual(2);

      // 9. Get tailor_for_job prompt
      const promptRes = await mcpCall(app, 'prompts/get', {
        name: 'tailor_for_job',
        arguments: { jobId },
      });
      expect(promptRes.error).toBeUndefined();
      expect(promptRes.result.messages[0].content.text).toContain(jobId);

      // 10. Delete job posting via MCP
      const delResult = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'delete_job_posting',
          arguments: { jobId },
        })
      );
      expect(delResult.deleted).toBe(true);

      // 11. Verify eventBus captured MCP change notifications
      const mcpResources = events.filter((e) => e.source === 'mcp').map((e) => e.resource);
      expect(mcpResources).toEqual(
        expect.arrayContaining(['companies', 'jobs', 'resumes', 'contacts', 'cover_letters'])
      );

      // 12. Verify /api/events/notify endpoint (used by stdio MCP transport)
      const beforeCount = events.length;
      const notifyRes = await app.request('/api/events/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource: 'jobs', id: 'abc', source: 'mcp' }),
      });
      expect(notifyRes.status).toBe(200);
      expect(events.length).toBe(beforeCount + 1);
      expect(events[events.length - 1]).toMatchObject({
        resource: 'jobs',
        id: 'abc',
        source: 'mcp',
      });

      // 13. Stateless GET/DELETE /mcp must return 405 with Allow: POST (never a broken 200 SSE stream)
      const getRes = await app.request('/mcp', {
        method: 'GET',
        headers: { Accept: 'text/event-stream' },
      });
      expect(getRes.status).toBe(405);
      expect(getRes.headers.get('allow')).toBe('POST');

      // 14. Official MCP SDK StreamableHTTPClientTransport connects and calls tools reliably
      const client = new Client({ name: 'sdk-e2e-test', version: '1.0.0' });
      const transport = new StreamableHTTPClientTransport(new URL('http://localhost:8787/mcp'), {
        fetch: async (input, init) =>
          app.request(input instanceof Request ? input : new Request(input, init)),
      });
      await client.connect(transport);
      const sdkTools = await client.listTools();
      expect(sdkTools.tools).toHaveLength(17);
      const overview = await client.callTool({ name: 'get_pipeline_overview', arguments: {} });
      expect(overview.isError).not.toBe(true);
      await client.close();
    } finally {
      unsub();
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces local Origin/Host security, atomic concurrency, strict validation, full snapshots, and 409 optimistic concurrency', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-mcp-hardening-'));
    const { db, sqlite } = createDatabase(':memory:');
    // Overlapping seedIfEmpty calls must still produce a single Master resume
    await Promise.all([seedIfEmpty(db, tmpDir), seedIfEmpty(db, tmpDir)]);
    const app = createApp(db, { uploadsDir: tmpDir, repoRoot: tmpDir });

    try {
      // 1. Security: foreign Origin and foreign Host are rejected with 403 on /mcp and /api/events/notify
      const evilOriginRes = await app.request('/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Origin: 'https://evil.example',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      });
      expect(evilOriginRes.status).toBe(403);
      expect(evilOriginRes.headers.get('access-control-allow-origin')).toBeNull();

      const evilPreflight = await app.request('/mcp', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example' },
      });
      expect(evilPreflight.status).toBe(403);

      const evilHostRes = await app.request('/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Host: 'evil.example:8787',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      });
      expect(evilHostRes.status).toBe(403);

      const evilNotifyRes = await app.request('/api/events/notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil.example',
        },
        body: JSON.stringify({ resource: 'jobs' }),
      });
      expect(evilNotifyRes.status).toBe(403);

      // 2. Concurrent create_company with the same name creates only one company
      const [c1, c2] = await Promise.all([
        mcpCall(app, 'tools/call', { name: 'create_company', arguments: { name: 'Acme Labs' } }),
        mcpCall(app, 'tools/call', { name: 'create_company', arguments: { name: 'acme labs' } }),
      ]);
      const c1Data = parseToolJson(c1);
      const c2Data = parseToolJson(c2);
      expect(c1Data.company.id).toBe(c2Data.company.id);
      expect([c1Data.created, c2Data.created].sort()).toEqual([false, true]);

      // Seed a recommendation letter so we can test cover-letter template inheritance & snapshot restore
      const recId = 'rec-1';
      sqlite
        .prepare(
          `INSERT INTO recommendation_letters
            (id, title, author_name, author_title, original_filename, mime_type, size_bytes, page_count, storage_path, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          recId,
          'Manager Reference',
          'Pat Kim',
          'Director of Eng',
          'ref.pdf',
          'application/pdf',
          100,
          1,
          'ref.pdf',
          new Date().toISOString(),
          new Date().toISOString()
        );

      const masterProfile = parseToolJson(
        await mcpCall(app, 'tools/call', { name: 'get_master_profile', arguments: {} })
      );
      const globalClId: string = masterProfile.globalCoverLetters[0].id;

      // Attach recommendation to global cover letter template
      parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'set_document_attachments',
          arguments: { targetType: 'cover_letter', targetId: globalClId, letterIds: [recId] },
        })
      );

      // 3. Create job posting inherits global cover-letter template attachments
      const jobA = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'create_job_posting',
          arguments: {
            companyId: c1Data.company.id,
            title: 'Staff Backend Engineer',
            sourceCoverLetterId: globalClId,
          },
        })
      );

      // 4. Reject explicit role-owned or missing sourceCoverLetterId without creating orphan company
      const badTemplate = await mcpCall(app, 'tools/call', {
        name: 'create_job_posting',
        arguments: {
          companyName: 'Should Roll Back Co',
          title: 'Engineer',
          sourceCoverLetterId: jobA.coverLetterId,
        },
      });
      expect(badTemplate.result?.isError).toBe(true);
      const overviewAfterFail = parseToolJson(
        await mcpCall(app, 'tools/call', { name: 'get_pipeline_overview', arguments: {} })
      );
      expect(
        overviewAfterFail.companies.some((c: any) => c.name === 'Should Roll Back Co')
      ).toBe(false);

      // 5. Concurrent patch_resume calls serialize atomically — neither edit is lost!
      const [p1, p2] = await Promise.all([
        mcpCall(app, 'tools/call', {
          name: 'patch_resume',
          arguments: {
            jobId: jobA.jobId,
            operations: [{ op: 'set_summary', summary: 'Concurrent summary survives' }],
          },
        }),
        mcpCall(app, 'tools/call', {
          name: 'patch_resume',
          arguments: {
            jobId: jobA.jobId,
            operations: [{ op: 'update_contact', website: 'https://concurrent.example.com' }],
          },
        }),
      ]);
      parseToolJson(p1);
      parseToolJson(p2);

      // 6. Concurrent update_job_posting calls preserve both notes and location
      await Promise.all([
        mcpCall(app, 'tools/call', {
          name: 'update_job_posting',
          arguments: { jobId: jobA.jobId, notes: 'Important referral note' },
        }),
        mcpCall(app, 'tools/call', {
          name: 'update_job_posting',
          arguments: { jobId: jobA.jobId, location: 'San Francisco, CA' },
        }),
      ]);

      // 7. Reject passing both jobId and resumeId to patch_resume
      const bothIdsRes = await mcpCall(app, 'tools/call', {
        name: 'patch_resume',
        arguments: {
          jobId: jobA.jobId,
          resumeId: jobA.resumeId,
          operations: [{ op: 'set_summary', summary: 'x' }],
        },
      });
      expect(bothIdsRes.result?.isError).toBe(true);

      // 8. Validate attachment target & letter IDs before clearing existing attachments
      const badAttach = await mcpCall(app, 'tools/call', {
        name: 'set_document_attachments',
        arguments: {
          targetType: 'cover_letter',
          targetId: jobA.coverLetterId,
          letterIds: ['nonexistent-rec'],
        },
      });
      expect(badAttach.result?.isError).toBe(true);

      // Concurrent identical attachment replacements do not create duplicate rows
      await Promise.all([
        mcpCall(app, 'tools/call', {
          name: 'set_document_attachments',
          arguments: { targetType: 'cover_letter', targetId: jobA.coverLetterId, letterIds: [recId] },
        }),
        mcpCall(app, 'tools/call', {
          name: 'set_document_attachments',
          arguments: { targetType: 'cover_letter', targetId: jobA.coverLetterId, letterIds: [recId] },
        }),
      ]);

      // 9. Upsert contact with invalid jobId rolls back without persisting orphan contact
      const badContact = await mcpCall(app, 'tools/call', {
        name: 'upsert_company_contact',
        arguments: {
          companyId: c1Data.company.id,
          jobId: 'nonexistent-job',
          name: 'Ghost Contact',
        },
      });
      expect(badContact.result?.isError).toBe(true);
      const contactsList = parseToolJson(
        await mcpCall(app, 'tools/call', { name: 'list_contacts', arguments: {} })
      );
      expect(contactsList.some((c: any) => c.name === 'Ghost Contact')).toBe(false);

      // 10. Cross-company contact linked to jobA appears in get_job_context().roleContacts
      const otherCompany = parseToolJson(
        await mcpCall(app, 'tools/call', { name: 'create_company', arguments: { name: 'Agency Partners' } })
      );
      const externalRecruiter = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'upsert_company_contact',
          arguments: {
            companyId: otherCompany.company.id,
            name: 'Sam Recruiter',
            title: 'External Recruiter',
            jobId: jobA.jobId,
            relationship: 'recruiter',
          },
        })
      );
      expect(externalRecruiter.relationship).toBe('recruiter');

      const ctx = parseToolJson(
        await mcpCall(app, 'tools/call', { name: 'get_job_context', arguments: { jobId: jobA.jobId } })
      );
      expect(ctx.resume.data.summary).toBe('Concurrent summary survives');
      expect(ctx.resume.data.contact.website).toBe('https://concurrent.example.com');
      expect(ctx.job.notes).toBe('Important referral note');
      expect(ctx.job.location).toBe('San Francisco, CA');
      expect(ctx.roleContacts.map((c: any) => c.name)).toContain('Sam Recruiter');
      expect(ctx.coverLetterAttachedRecommendations.map((r: any) => r.id)).toEqual([recId]);
      expect(ctx.diffsVsMaster.some((d: any) => d.area === 'Contact')).toBe(true);

      // 11. Cover letter edit auto-snapshot captures title/company/body/attachments & restores them
      const beforeCoverEdit = await mcpCall(app, 'tools/call', {
        name: 'update_cover_letter',
        arguments: {
          jobId: jobA.jobId,
          title: 'Changed Title',
          company: 'Changed Co',
          bodyMarkdown: 'New body',
        },
      });
      const updatedCl = parseToolJson(beforeCoverEdit);
      const restoreRes = await app.request(
        `/api/jobs/${jobA.jobId}/snapshots/${updatedCl.backupSnapshot.id}/restore`,
        { method: 'POST' }
      );
      expect(restoreRes.status).toBe(200);
      const restored = await restoreRes.json();
      expect(restored.coverLetter.title).toBe('Acme Labs — Staff Backend Engineer');
      expect(restored.coverLetter.company).toBe('Acme Labs');
      expect(restored.coverLetter.bodyMarkdown).not.toBe('New body');

      // 12. Optimistic concurrency: stale expectedUpdatedAt returns 409 Conflict with current server copy
      const stalePut = await app.request(`/api/resumes/${jobA.resumeId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Stale overwrite attempt',
          expectedUpdatedAt: '1999-01-01T00:00:00.000Z',
        }),
      });
      expect(stalePut.status).toBe(409);
      const conflictPayload = await stalePut.json();
      expect(conflictPayload.current.id).toBe(jobA.resumeId);

      // 13. MCP patch_resume allows template switching on unsubmitted jobs, blocks on submitted jobs
      const switchOk = parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'patch_resume',
          arguments: {
            jobId: jobA.jobId,
            operations: [{ op: 'update_config', template_name: 'ats-modern' }],
          },
        })
      );
      expect(switchOk.applied).toContain('Updated resume layout/style config');

      parseToolJson(
        await mcpCall(app, 'tools/call', {
          name: 'update_job_posting',
          arguments: { jobId: jobA.jobId, stage: 'applied' },
        })
      );

      const switchBlocked = await mcpCall(app, 'tools/call', {
        name: 'patch_resume',
        arguments: {
          jobId: jobA.jobId,
          operations: [{ op: 'update_config', template_name: 'single-column' }],
        },
      });
      expect(switchBlocked.result?.isError).toBe(true);
      expect(switchBlocked.result?.content?.[0]?.text).toMatch(/submitted/i);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
