// Loopback-only synthetic API for production-worker browser tests. Never connects to MongoDB or providers.
import http from 'node:http';
let state, sessions, nextUpload;
const reset = () => {
  state = { online: true, submissions: 0, uploads: 0, attachments: 0, deleted: false, failSos: false, failVote: false, rejectEvidenceOnce: false, evidenceCategories: ['accident', 'hazard', 'infrastructure'] };
  sessions = new Map();
  nextUpload = 1;
};
reset();
const incident = () => ({ id: 'fixture-hazard', title: 'Test fallen tree', severity: 4, category: 'hazard', lat: .001, lng: .001, isVerified: false, isActive: true, activeUntil: new Date(Date.now() + 3600000).toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const buffer = Buffer.concat(chunks);
  const json = (body, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  const isBinary = (req.headers['content-type'] || '').includes('application/octet-stream');
  let body = {};
  if (!isBinary && buffer.length) {
    try { body = JSON.parse(buffer.toString('utf8')); } catch { return json({ error: 'Invalid fixture JSON' }, 400); }
  }
  if (url.pathname === '/control') { if (req.method === 'POST') { if (body.reset) reset(); Object.assign(state, body); } return json(state); }
  if (url.pathname === '/health') return json({ status: 'fixture' });
  if (!state.online) return json({ error: 'Fixture connection unavailable' }, 503);
  if (url.pathname === '/api/auth/me') return json({ user: { id: 'user-a', name: 'Test author' } });
  if (url.pathname === '/api/incidents/evidence-policy') return json({ categories: state.evidenceCategories, radiusM: 250, maxAccuracyM: 100, maxFixAgeMs: 120000, captureWindowMs: 900000 });
  if (url.pathname === '/api/incidents/sync') return json({ changes: state.deleted ? [] : [incident()], reset: true, hasMore: false, cursor: state.deleted ? 'fixture-deletion' : 'fixture-cursor' });
  if (url.pathname === '/api/incidents' && req.method === 'POST') { state.submissions++; return json({ incident: { ...body, id: 'server-report' } }, 201); }
  const mediaMatch = url.pathname.match(/^\/api\/incidents\/([^/]+)\/media$/);
  if (mediaMatch && req.method === 'PATCH') {
    if (state.rejectEvidenceOnce) {
      state.rejectEvidenceOnce = false;
      return json({ error: 'Photo failed fixture evidence check. Retake on-site.', evidenceRequired: true }, 422);
    }
    const ids = Array.isArray(body.uploadIds) ? body.uploadIds : [];
    const attached = ids.map(id => sessions.get(id)).filter(Boolean);
    if (!attached.length) return json({ error: 'Missing upload receipts.' }, 403);
    state.attachments++;
    return json({ incident: { id: mediaMatch[1], isActive: true, mediaUrls: attached.map(s => s.receipt?.url).filter(Boolean) } });
  }
  if (url.pathname === '/api/uploads' && req.method === 'POST') {
    const existing = [...sessions.values()].find(s => s.reportId === body.reportId && s.fileId === body.fileId);
    if (existing) {
      if (existing.sha256 !== body.sha256) return json({ error: 'Attachment ID already has different content.' }, 409);
      return json({ id: existing.id, partSize: 262144, parts: existing.parts, status: existing.status, receipt: existing.receipt });
    }
    const id = String(nextUpload++).padStart(24, '0');
    const parts = Math.max(1, Math.ceil((body.bytes || 1) / 262144));
    const session = { id, reportId: body.reportId, fileId: body.fileId, sha256: body.sha256, capture: body.capture || null, parts, status: 'pending', received: new Set(), receipt: null };
    sessions.set(id, session);
    state.uploads++;
    return json({ id, partSize: 262144, parts, status: 'pending', receipt: null }, 201);
  }
  const partMatch = url.pathname.match(/^\/api\/uploads\/([a-f0-9]{24})\/parts\/(\d+)$/);
  if (partMatch && req.method === 'PUT') {
    const session = sessions.get(partMatch[1]);
    if (!session) return json({ error: 'Upload not found' }, 404);
    session.received.add(Number(partMatch[2]));
    return json({ received: Number(partMatch[2]) });
  }
  const completeMatch = url.pathname.match(/^\/api\/uploads\/([a-f0-9]{24})\/complete$/);
  if (completeMatch && req.method === 'POST') {
    const session = sessions.get(completeMatch[1]);
    if (!session) return json({ error: 'Upload not found' }, 404);
    session.status = 'uploaded';
    session.receipt = { url: `https://res.cloudinary.com/fixture/image/upload/v1/${session.id}.jpg`, type: 'image', isSensitive: true };
    return json({ receipt: session.receipt });
  }
  const uploadGetMatch = url.pathname.match(/^\/api\/uploads\/([a-f0-9]{24})$/);
  if (uploadGetMatch && req.method === 'GET') {
    const session = sessions.get(uploadGetMatch[1]);
    if (!session) return json({ error: 'Upload not found' }, 404);
    return json({ id: session.id, partSize: 262144, parts: session.parts, status: session.status, receipt: session.receipt, received: [...session.received] });
  }
  if (url.pathname === '/api/incidents/fixture-hazard') return json({ incident: { ...incident(), description: 'Full incident details loaded from the existing API', mediaMeta: [] } });
  if (url.pathname.endsWith('/comments')) return json({ comments: [], pagination: { page: 1, total: 0, totalPages: 0 } });
  if (url.pathname.endsWith('/vote') && state.failVote) return json({ error: 'Mock vote rejected' }, 503);
  if (url.pathname === '/api/users/sos' && state.failSos) return json({ error: 'Mock provider unavailable. No delivery confirmation.' }, 503);
  if (url.pathname.includes('prediction')) return json({ zone_risk: null, factors: [] });
  if (url.pathname === '/api/journeys') return json({ journeys: [] });
  if (url.pathname.startsWith('/socket.io')) return json({ error: 'Fixture socket intentionally unavailable' }, 503);
  return json({});
});
server.listen(Number(process.env.GEOGUARD_FIXTURE_PORT || 5077), '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
