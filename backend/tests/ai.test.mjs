// The AI layer with a fake network: which provider is picked, and what is sent and read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAi } from '../src/ai.js';

const photo = { mime: 'image/jpeg', data: Buffer.from('fake-image-bytes') };
const reply = (content) => async (url, init) => {
  reply.last = { url, init, body: JSON.parse(init.body) };
  return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) };
};

test('no keys means demo mode, and AI_MODE=demo wins over any key', () => {
  assert.equal(createAi({}).demo, true);
  assert.equal(createAi({ GEMINI_API_KEY: 'k', AI_MODE: 'demo' }).demo, true);
});

test('a Gemini key sends the photo to Google in the OpenAI format', async () => {
  const ai = createAi({ GEMINI_API_KEY: 'secret-key' }, reply('```json\n{"category":"cleaning","complexity":"high","area":"מטבח","summary":"כלים בכיור"}\n```'));
  assert.equal(ai.demo, false);
  const r = await ai.analyze(photo);
  assert.deepEqual(r, { category: 'cleaning', complexity: 'high', area: 'מטבח', summary: 'כלים בכיור', demo: false });
  const { url, init, body } = reply.last;
  assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  assert.equal(init.headers.authorization, 'Bearer secret-key');
  assert.match(body.messages[0].content[1].image_url.url, /^data:image\/jpeg;base64,/);
});

test('the Neon gateway keeps its own path and wins when both are set', async () => {
  const ai = createAi({ NEON_AI_GATEWAY_BASE_URL: 'https://gw.example', NEON_AI_GATEWAY_TOKEN: 't', GEMINI_API_KEY: 'k' }, reply('{"retake":true,"reason":"חשוך"}'));
  const r = await ai.analyze(photo);
  assert.deepEqual(r, { retake: true, reason: 'חשוך', demo: false });
  assert.equal(reply.last.url, 'https://gw.example/v1/chat/completions');
});

test('an unusable answer or an HTTP error is an error, never a guess', async () => {
  await assert.rejects(createAi({ GEMINI_API_KEY: 'k' }, reply('no json here')).analyze(photo));
  await assert.rejects(createAi({ GEMINI_API_KEY: 'k' }, reply('{"category":"x","complexity":"low"}')).analyze(photo));
  const down = async () => ({ ok: false, status: 429, json: async () => ({}) });
  await assert.rejects(createAi({ GEMINI_API_KEY: 'k' }, down).analyze(photo), /429/);
});
