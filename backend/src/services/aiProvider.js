const { GoogleGenerativeAI } = require('@google/generative-ai');
const { geminiModelName } = require('./geminiModel');
const { withTimeout } = require('./aiTimeout');

const DEFAULT_META_API_URL = 'https://api.meta.ai/v1/chat/completions';
const DEFAULT_META_MODEL = 'muse-ember-1.0';
const VALID_REASONING_EFFORTS = new Set(['minimal', 'low', 'medium', 'high', 'max']);

const metaApiKey = (env = process.env) => (env.META_API_KEY || env.MODEL_API_KEY || '').trim();
const metaModelName = (env = process.env) => env.META_MODEL?.trim() || DEFAULT_META_MODEL;
const metaApiUrl = (env = process.env) => env.META_API_URL?.trim() || DEFAULT_META_API_URL;
const metaReasoningEffort = (env = process.env) => {
  const configured = (env.META_REASONING_EFFORT || 'low').trim().toLowerCase();
  return VALID_REASONING_EFFORTS.has(configured) ? configured : 'low';
};

// Determine configured AI providers in priority order.
// AI_PROVIDER=meta|muse|gemini pins a single provider; default "auto" prefers Meta Muse then Gemini.
const providerOrder = (env = process.env) => {
  const mode = (env.AI_PROVIDER || 'auto').trim().toLowerCase();
  const hasMeta = Boolean(metaApiKey(env));
  const hasGemini = Boolean(env.GEMINI_API_KEY?.trim());
  if (mode === 'meta' || mode === 'muse' || mode === 'llama') return hasMeta ? ['meta'] : [];
  if (mode === 'gemini') return hasGemini ? ['gemini'] : [];
  const order = [];
  if (hasMeta) order.push('meta');
  if (hasGemini) order.push('gemini');
  return order;
};

// Extracts text from OpenAI-compatible (/v1/chat/completions) and native Meta response envelopes.
const extractMetaText = (body) => {
  const choiceContent = body?.choices?.[0]?.message?.content;
  if (typeof choiceContent === 'string') return choiceContent;
  if (Array.isArray(choiceContent)) {
    const joined = choiceContent.map(part => (typeof part === 'string' ? part : part?.text || '')).join('').trim();
    if (joined) return joined;
  }
  const nativeContent = body?.completion_message?.content;
  if (typeof nativeContent === 'string') return nativeContent;
  if (typeof nativeContent?.text === 'string') return nativeContent.text;
  if (Array.isArray(nativeContent)) {
    const joined = nativeContent.map(part => (typeof part === 'string' ? part : part?.text || '')).join('').trim();
    if (joined) return joined;
  }
  return '';
};

// Strips optional markdown code fences before JSON.parse.
const parseJsonPayload = (raw) => {
  const trimmed = String(raw || '').trim();
  const unwrapped = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(unwrapped);
};

const callGeminiJson = async ({ prompt, imagePayload = null, timeoutMs = 12000, env = process.env }) => {
  const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY.trim());
  const model = genAI.getGenerativeModel({
    model: geminiModelName(),
    generationConfig: { responseMimeType: 'application/json' },
  });
  const content = imagePayload?.base64Data
    ? [prompt, { inlineData: { data: imagePayload.base64Data, mimeType: imagePayload.mimeType || 'image/jpeg' } }]
    : prompt;
  const result = await withTimeout(model.generateContent(content), timeoutMs);
  return parseJsonPayload(result.response.text());
};

const callMetaChat = async ({ messages, json = false, jsonSchema = null, timeoutMs = 12000, env = process.env, fetcher = fetch }) => {
  const model = metaModelName(env);
  const payload = {
    model,
    messages,
    ...(model.startsWith('muse-') && { reasoning_effort: metaReasoningEffort(env) }),
    ...(jsonSchema
      ? { response_format: { type: 'json_schema', json_schema: jsonSchema } }
      : json && { response_format: { type: 'json_object' } }),
  };
  const response = await withTimeout(
    fetcher(metaApiUrl(env), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${metaApiKey(env)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    }),
    timeoutMs + 500
  );
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = body?.error?.message || body?.message || `HTTP ${response.status}`;
    throw new Error(`Meta Muse API error (${response.status}): ${detail}`);
  }
  const text = extractMetaText(body);
  if (!text) throw new Error('Meta Muse API returned empty content');
  return text;
};

const callMetaJson = async ({ prompt, imagePayload = null, jsonSchema = null, timeoutMs = 12000, env = process.env, fetcher = fetch }) => {
  const userContent = imagePayload?.base64Data
    ? [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: `data:${imagePayload.mimeType || 'image/jpeg'};base64,${imagePayload.base64Data}` } },
      ]
    : prompt;
  const text = await callMetaChat({
    messages: [
      { role: 'developer', content: 'Respond strictly with a single valid JSON object matching the requested schema.' },
      { role: 'user', content: userContent },
    ],
    json: true,
    jsonSchema,
    timeoutMs,
    env,
    fetcher,
  });
  return parseJsonPayload(text);
};

/**
 * Generates a structured JSON object using the first available configured provider
 * (Meta Muse or Gemini). Falls back to the next configured provider on failure.
 * Returns { provider, data } or null when no provider is configured.
 */
const generateJson = async ({
  prompt,
  imagePayload = null,
  jsonSchema = null,
  timeoutMs = 12000,
  env = process.env,
  fetcher = fetch,
  geminiCaller = callGeminiJson,
  metaCaller = callMetaJson,
}) => {
  const providers = providerOrder(env);
  let lastError = null;
  for (const provider of providers) {
    try {
      const data = provider === 'gemini'
        ? await geminiCaller({ prompt, imagePayload, timeoutMs, env })
        : await metaCaller({ prompt, imagePayload, jsonSchema, timeoutMs, env, fetcher });
      if (data && typeof data === 'object') {
        return { provider, data };
      }
    } catch (err) {
      lastError = err;
      console.error(`AI provider (${provider}) error:`, err.message);
    }
  }
  if (lastError && providers.length) throw lastError;
  return null;
};

/**
 * Generates a conversational reply using Meta Muse or Gemini.
 */
const chatText = async ({
  systemPrompt,
  messages,
  timeoutMs = 15000,
  env = process.env,
  fetcher = fetch,
}) => {
  const providers = providerOrder(env);
  if (!providers.length) {
    throw new Error('No AI provider configured (set META_API_KEY or GEMINI_API_KEY)');
  }
  let lastError = null;
  for (const provider of providers) {
    try {
      if (provider === 'gemini') {
        const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY.trim());
        const formatted = messages.map(msg => ({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.text }],
        }));
        const model = genAI.getGenerativeModel({ model: geminiModelName() }, { timeout: timeoutMs });
        const chat = model.startChat({
          history: formatted.slice(0, -1),
          systemInstruction: { role: 'system', parts: [{ text: systemPrompt }] },
        });
        const latest = formatted[formatted.length - 1];
        const result = await withTimeout(chat.sendMessage(latest.parts[0].text), timeoutMs);
        return { provider: 'gemini', text: result.response.text() };
      }
      const metaMessages = [
        { role: 'developer', content: systemPrompt },
        ...messages.map(msg => ({ role: msg.role === 'user' ? 'user' : 'assistant', content: msg.text })),
      ];
      const text = await callMetaChat({ messages: metaMessages, json: false, timeoutMs, env, fetcher });
      return { provider: 'meta', text };
    } catch (err) {
      lastError = err;
      console.error(`AI chat provider (${provider}) error:`, err.message);
    }
  }
  throw lastError || new Error('AI chat failed');
};

module.exports = {
  DEFAULT_META_API_URL,
  DEFAULT_META_MODEL,
  metaApiKey,
  metaModelName,
  metaApiUrl,
  metaReasoningEffort,
  providerOrder,
  extractMetaText,
  parseJsonPayload,
  generateJson,
  chatText,
};
