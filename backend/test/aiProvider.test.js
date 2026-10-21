const test = require('node:test');
const assert = require('node:assert/strict');
const {
  providerOrder,
  metaReasoningEffort,
  extractMetaText,
  parseJsonPayload,
  generateJson,
  chatText,
} = require('../src/services/aiProvider');
const { verifyIncidentText } = require('../src/services/textVerification.service');
const { verifyIncidentImage } = require('../src/services/imageVerification.service');

test('providerOrder prefers Meta Muse in auto mode and supports MODEL_API_KEY and AI_PROVIDER overrides', () => {
  assert.deepEqual(providerOrder({}), []);
  assert.deepEqual(providerOrder({ GEMINI_API_KEY: 'g', META_API_KEY: 'm' }), ['meta', 'gemini']);
  assert.deepEqual(providerOrder({ MODEL_API_KEY: 'm' }), ['meta']);
  assert.deepEqual(providerOrder({ AI_PROVIDER: 'muse', GEMINI_API_KEY: 'g', META_API_KEY: 'm' }), ['meta']);
  assert.deepEqual(providerOrder({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'g', META_API_KEY: 'm' }), ['gemini']);
  assert.equal(metaReasoningEffort({ META_REASONING_EFFORT: 'medium' }), 'medium');
  // Meta Muse rejects "none" with HTTP 400; invalid values fall back safely to "low".
  assert.equal(metaReasoningEffort({ META_REASONING_EFFORT: 'none' }), 'low');
});

test('extractMetaText supports OpenAI-compatible and native Meta response envelopes', () => {
  assert.equal(extractMetaText({ choices: [{ message: { content: '{"ok":true}' } }] }), '{"ok":true}');
  assert.equal(extractMetaText({ completion_message: { content: { type: 'text', text: '{"ok":true}' } } }), '{"ok":true}');
  assert.equal(extractMetaText({ choices: [{ message: { content: [{ type: 'text', text: 'hello' }] } }] }), 'hello');
  assert.deepEqual(parseJsonPayload('```json\n{"semantic_score":0.9}\n```'), { semantic_score: 0.9 });
});

test('generateJson calls Meta Muse API with developer role, reasoning_effort and vision data URI', async () => {
  let capturedUrl = null;
  let capturedBody = null;
  let capturedAuth = null;
  const fetcher = async (url, opts) => {
    capturedUrl = url;
    capturedAuth = opts.headers.Authorization;
    capturedBody = JSON.parse(opts.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: '{"is_fake":false,"scene_matches_report":true,"visual_score":0.9,"location_consistent":true,"location_confidence":0.8,"reason":"Matches road scene"}' } }],
      }),
    };
  };

  const result = await generateJson({
    prompt: 'Verify this report image',
    imagePayload: { base64Data: 'AAAA', mimeType: 'image/jpeg' },
    env: { AI_PROVIDER: 'auto', GEMINI_API_KEY: 'unused-when-meta-ok', META_API_KEY: 'meta-test-key', META_MODEL: 'muse-spark-1.3' },
    fetcher,
    geminiCaller: async () => { throw new Error('should not call gemini when meta succeeds'); },
  });

  assert.equal(result.provider, 'meta');
  assert.equal(result.data.scene_matches_report, true);
  assert.equal(capturedUrl, 'https://api.meta.ai/v1/chat/completions');
  assert.equal(capturedAuth, 'Bearer meta-test-key');
  assert.equal(capturedBody.model, 'muse-spark-1.3');
  assert.equal(capturedBody.reasoning_effort, 'low');
  assert.equal(capturedBody.messages[0].role, 'developer');
  assert.deepEqual(capturedBody.response_format, { type: 'json_object' });
  assert.equal(capturedBody.messages[1].content[1].type, 'image_url');
  assert.equal(capturedBody.messages[1].content[1].image_url.url, 'data:image/jpeg;base64,AAAA');
});

test('generateJson falls back to Gemini when Meta Muse fails', async () => {
  const result = await generateJson({
    prompt: 'Check fallback',
    env: { AI_PROVIDER: 'auto', META_API_KEY: 'bad-meta', GEMINI_API_KEY: 'good-gemini' },
    metaCaller: async () => { throw new Error('Meta Muse API error (401)'); },
    geminiCaller: async () => ({ ok: true }),
  });
  assert.equal(result.provider, 'gemini');
  assert.deepEqual(result.data, { ok: true });
});

test('chatText supports Meta Muse with developer prompt when GEMINI_API_KEY is absent', async () => {
  let capturedBody = null;
  const fetcher = async (_url, opts) => {
    capturedBody = JSON.parse(opts.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: 'Stay alert near reported hazards.' } }],
      }),
    };
  };
  const reply = await chatText({
    systemPrompt: 'You are GeoGuard Assistant.',
    messages: [{ role: 'user', text: 'How do I report a hazard?' }],
    env: { META_API_KEY: 'meta-test-key' },
    fetcher,
  });
  assert.equal(reply.provider, 'meta');
  assert.equal(reply.text, 'Stay alert near reported hazards.');
  assert.equal(capturedBody.model, 'muse-ember-1.0');
  assert.equal(capturedBody.messages[0].role, 'developer');
});

test('verifyIncidentText and verifyIncidentImage record meta_muse source and accept non-Latin AI-verified reports', async () => {
  const textRes = await verifyIncidentText({
    category: 'hazard',
    title: 'सड़क पर बड़ा पेड़ गिर गया है',
    description: 'मुख्य सड़क पर एक बड़ा पेड़ गिरने से रास्ता बंद हो गया है।',
    aiEvaluator: async () => ({ provider: 'meta', semantic_score: 0.94, spam_score: 0.02, contradiction: false, suggested_category: 'hazard', reason: 'Clear Hindi hazard report' }),
  });
  assert.equal(textRes.source, 'meta_muse+classifier');
  assert.equal(textRes.decision, 'accepted');
  assert.deepEqual(textRes.spam_flags, []);

  const imgRes = await verifyIncidentImage({
    category: 'accident',
    title: 'Car collision near junction',
    description: 'Two cars collided blocking one lane of traffic.',
    mediaUrls: ['https://res.cloudinary.com/demo/image/upload/v1/a.jpg'],
    imageFetcher: async () => ({ buffer: Buffer.from('x'), base64Data: 'eA==', mimeType: 'image/jpeg' }),
    visionEvaluator: async () => ({
      _provider: 'meta',
      is_fake: false,
      scene_matches_report: true,
      visual_score: 0.88,
      location_consistent: true,
      location_confidence: 0.7,
      tags: ['car', 'road'],
      reason: 'Scene matches traffic collision',
    }),
  });
  assert.equal(imgRes.source, 'meta_muse_vision+location_clues');
  assert.equal(imgRes.needs_review, false);
});
