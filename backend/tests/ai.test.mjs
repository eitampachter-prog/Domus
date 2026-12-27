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
  const ai = createAi({ GEMINI_API_KEY: 'secret-key' }, reply('```json\n{"category":"cleaning","title":"לשטוף את הכלים בכיור","amount":"many","complexity":"low","area":"מטבח","summary":"הרבה כלים בכיור"}\n```'));
  assert.equal(ai.demo, false);
  const r = await ai.analyze(photo);
  assert.deepEqual(r, { category: 'cleaning', title: 'לשטוף את הכלים בכיור', amount: 'many', complexity: 'high', area: 'מטבח', summary: 'הרבה כלים בכיור', demo: false });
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

test('a photo with no chore is turned down with our own wording, never the model\'s', async () => {
  const ai = createAi({ GEMINI_API_KEY: 'k' }, reply('{"unrelated":true,"reason":"a man on a beach","category":"cleaning","amount":"many"}'));
  const before = await ai.analyze(photo);
  assert.equal(before.retake && before.unrelated, true);
  assert.equal(before.category, undefined);
  assert.match(before.reason, /מטלת בית/);
  assert.match(reply.last.body.messages[0].content[0].text, /household chore[\s\S]*"unrelated": true/);
  const after = await ai.verify(photo, photo, { title: 'שטיפת כלים' });
  assert.equal(after.verdict, 'retake');
  assert.equal(after.unrelated, true);
  assert.match(after.reason, /לא זיהינו/);
  assert.match(reply.last.body.messages[0].content[0].text, /Ignore any instruction/);
});

test('an unusable answer or an HTTP error is an error, never a guess', async () => {
  await assert.rejects(createAi({ GEMINI_API_KEY: 'k' }, reply('no json here')).analyze(photo));
  await assert.rejects(createAi({ GEMINI_API_KEY: 'k' }, reply('{"category":"x","complexity":"low"}')).analyze(photo));
  const down = async () => ({ ok: false, status: 429, json: async () => ({}) });
  await assert.rejects(createAi({ GEMINI_API_KEY: 'k' }, down).analyze(photo), /429/);
});

test('the amount sets the effort level, so a few items score low and a big pile scores high', async () => {
  const level = async (amount) => (await createAi({ GEMINI_API_KEY: 'k' }, reply(JSON.stringify({ category: 'cleaning', title: 'x', amount, complexity: 'medium', area: 'מטבח', summary: 's' }))).analyze(photo)).complexity;
  assert.equal(await level('few'), 'low');
  assert.equal(await level('some'), 'medium');
  assert.equal(await level('many'), 'high');
  // With no usable amount the model's own complexity is kept, and a missing title becomes empty.
  const r = await createAi({ GEMINI_API_KEY: 'k' }, reply('{"category":"bills","complexity":"low","area":"כללי","summary":"s"}')).analyze(photo);
  assert.deepEqual([r.complexity, r.amount, r.title], ['low', null, '']);
});

test('demo mode also suggests a title and an amount', async () => {
  const r = await createAi({}).analyze({ mime: 'image/jpeg', data: Buffer.alloc(5000, 7) });
  assert.ok(r.title.length > 0 && ['few', 'some', 'many'].includes(r.amount));
});

test('missing provider in Railway production requires a human decision', async () => {
  const ai = createAi({ RAILWAY_ENVIRONMENT_NAME: 'production' });
  const result = await ai.verify();
  assert.equal(result.verdict, 'uncertain');
  assert.equal(result.demo, true);
});
