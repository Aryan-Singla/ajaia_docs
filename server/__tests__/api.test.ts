import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { createDatabase, SEEDED_DEMO_PASSWORD } from '../db.js';

function createTestHarness() {
  const db = createDatabase({ dbPath: ':memory:' });
  const app = createApp(db);
  return { db, app };
}

async function loginAs(app: ReturnType<typeof createApp>, email: string, password = SEEDED_DEMO_PASSWORD) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  const token = res.body.token as string;
  return { token, user: res.body.user, authHeader: `Bearer ${token}` };
}

describe('Ajaia Docs API', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    ({ app } = createTestHarness());
  });

  it('returns healthy status from /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated requests to protected routes with 401', async () => {
    const res = await request(app).get('/api/documents');
    expect(res.status).toBe(401);
  });

  it('rejects invalid credentials on login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aryan@ajaia.test', password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('supports creating, renaming, editing, sanitizing, and deleting documents', async () => {
    const aryan = await loginAs(app, 'aryan@ajaia.test');

    // Create with unsafe script tag to verify server-side sanitization
    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', aryan.authHeader)
      .send({
        title: 'Sanitization Spec',
        content: '<h1>Plan</h1><p>Keep <strong>bold</strong> text.</p><script>alert(1)</script>',
      });

    expect(createRes.status).toBe(201);
    const docId = createRes.body.document.id as string;
    expect(createRes.body.document.title).toBe('Sanitization Spec');
    expect(createRes.body.document.content).toContain('<h1>Plan</h1>');
    expect(createRes.body.document.content).toContain('<strong>bold</strong>');
    expect(createRes.body.document.content).not.toContain('<script>');

    // Verify HTML entities are decoded cleanly in preview text
    const entityRes = await request(app)
      .post('/api/documents')
      .set('Authorization', aryan.authHeader)
      .send({
        title: 'Notes & Spec',
        content: '<h1>Notes &amp; Spec</h1><p>Fast &amp; clean.</p>',
      });
    expect(entityRes.status).toBe(201);
    expect(entityRes.body.document.preview).toContain('Notes & Spec');
    expect(entityRes.body.document.preview).not.toContain('&amp;');

    // Rename & edit
    const patchRes = await request(app)
      .patch(`/api/documents/${docId}`)
      .set('Authorization', aryan.authHeader)
      .send({
        title: 'Updated Spec',
        content: '<h1>Updated</h1><ul><li>First</li><li>Second</li></ul>',
        createSnapshot: true,
        snapshotReason: 'Added checklist',
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.document.title).toBe('Updated Spec');
    expect(patchRes.body.document.wordCount).toBe(3);

    // Fetch versions and verify snapshot exists
    const versionsRes = await request(app)
      .get(`/api/documents/${docId}/versions`)
      .set('Authorization', aryan.authHeader);
    expect(versionsRes.status).toBe(200);
    expect(versionsRes.body.versions.length).toBeGreaterThanOrEqual(2);

    // Delete
    const delRes = await request(app)
      .delete(`/api/documents/${docId}`)
      .set('Authorization', aryan.authHeader);
    expect(delRes.status).toBe(200);

    const missingRes = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', aryan.authHeader);
    expect(missingRes.status).toBe(404);
  });

  it('imports .md and .txt files into editable documents and rejects unsupported types', async () => {
    const aryan = await loginAs(app, 'aryan@ajaia.test');

    // Import Markdown
    const mdBuffer = Buffer.from('# Launch Notes\n\n- Ship **MVP**\n- Verify tests\n');
    const mdRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', aryan.authHeader)
      .attach('file', mdBuffer, 'launch_notes.md');

    expect(mdRes.status).toBe(201);
    expect(mdRes.body.document.title).toBe('launch notes');
    expect(mdRes.body.document.sourceFileName).toBe('launch_notes.md');
    expect(mdRes.body.document.content).toContain('<h1>Launch Notes</h1>');
    expect(mdRes.body.document.content).toContain('<strong>MVP</strong>');

    // Import TXT
    const txtBuffer = Buffer.from('First paragraph.\n\nSecond paragraph.');
    const txtRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', aryan.authHeader)
      .attach('file', txtBuffer, 'meeting-summary.txt');

    expect(txtRes.status).toBe(201);
    expect(txtRes.body.document.content).toContain('<p>First paragraph.</p>');
    expect(txtRes.body.document.content).toContain('<p>Second paragraph.</p>');

    // Reject unsupported extension
    const badRes = await request(app)
      .post('/api/documents/import')
      .set('Authorization', aryan.authHeader)
      .attach('file', Buffer.from('binary'), 'malware.exe');

    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toMatch(/Unsupported file type/i);
  });

  it('enforces Owner, Editor, Viewer, and unauthorized access control rules', async () => {
    const aryan = await loginAs(app, 'aryan@ajaia.test');
    const maya = await loginAs(app, 'maya@ajaia.test');
    const jordan = await loginAs(app, 'jordan@ajaia.test');

    // Owner creates private doc
    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', aryan.authHeader)
      .send({ title: 'Private Roadmap', content: '<p>Confidential draft</p>' });
    const docId = createRes.body.document.id as string;

    // Maya and Jordan have no access yet
    const unauthGet = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', maya.authHeader);
    expect(unauthGet.status).toBe(403);

    // Owner shares with Maya as viewer
    const shareViewer = await request(app)
      .post(`/api/documents/${docId}/shares`)
      .set('Authorization', aryan.authHeader)
      .send({ email: 'maya@ajaia.test', role: 'viewer' });
    expect(shareViewer.status).toBe(201);

    // Maya can read, cannot edit, cannot delete, cannot reshare
    expect(
      (await request(app).get(`/api/documents/${docId}`).set('Authorization', maya.authHeader)).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/documents/${docId}`)
          .set('Authorization', maya.authHeader)
          .send({ content: '<p>Attempted edit</p>' })
      ).status
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/documents/${docId}`).set('Authorization', maya.authHeader))
        .status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/documents/${docId}/shares`)
          .set('Authorization', maya.authHeader)
          .send({ email: 'jordan@ajaia.test', role: 'viewer' })
      ).status
    ).toBe(403);

    // Upgrade Maya to editor
    const shareEditor = await request(app)
      .post(`/api/documents/${docId}/shares`)
      .set('Authorization', aryan.authHeader)
      .send({ email: 'maya@ajaia.test', role: 'editor' });
    expect(shareEditor.status).toBe(200);

    // Maya can now edit, but still cannot delete or manage shares
    const editorPatch = await request(app)
      .patch(`/api/documents/${docId}`)
      .set('Authorization', maya.authHeader)
      .send({ content: '<p>Edited by Maya</p>' });
    expect(editorPatch.status).toBe(200);
    expect(editorPatch.body.document.content).toContain('Edited by Maya');

    expect(
      (await request(app).delete(`/api/documents/${docId}`).set('Authorization', maya.authHeader))
        .status
    ).toBe(403);

    // Jordan still blocked
    expect(
      (await request(app).get(`/api/documents/${docId}`).set('Authorization', jordan.authHeader))
        .status
    ).toBe(403);

    // Owner revokes Maya
    const revokeRes = await request(app)
      .delete(`/api/documents/${docId}/shares/${maya.user.id}`)
      .set('Authorization', aryan.authHeader);
    expect(revokeRes.status).toBe(200);

    expect(
      (await request(app).get(`/api/documents/${docId}`).set('Authorization', maya.authHeader)).status
    ).toBe(403);
  });
});
