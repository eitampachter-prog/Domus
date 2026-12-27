// The house guide: shared inside one home, invisible to others, and matched to a room.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { neon } from '@neondatabase/serverless';
import { createApp } from '../src/app.js';
import { createAi } from '../src/ai.js';

const sql = neon(process.env.DATABASE_URL);
const app = createApp({ sql, verify: async (token) => ({ id: token }), ai: createAi({}) });
const run = Date.now();

async function call(who, method, path, body) {
  const res = await app.request(`/api${path}`, {
    method, headers: { authorization: `Bearer guide-${who}-${run}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
const titles = async (who, area) =>
  (await call(who, 'GET', `/guide${area ? `?area=${encodeURIComponent(area)}` : ''}`)).body.tips.map((t) => t.title);

before(async () => {
  assert.equal((await call('ann', 'POST', '/households', { name: 'בית', memberName: 'אן' })).status, 201);
  assert.equal((await call('zed', 'POST', '/households', { name: 'אחר', memberName: 'זד' })).status, 201);
  const { invite_code: code } = (await call('ann', 'GET', '/household')).body.household;
  assert.equal((await call('ben', 'POST', '/households/join', { code, name: 'בן' })).status, 200);
});

test('a tip is shared with the home, and any member can edit or remove it', async () => {
  const { status, body: { id } } = await call('ann', 'POST', '/guide', { title: '  ברז ראשי ', body: 'מתחת לכיור', area: 'מטבח' });
  assert.equal(status, 201);
  const [tip] = (await call('ben', 'GET', '/guide')).body.tips;
  assert.deepEqual([tip.title, tip.body, tip.area, tip.updated_by_name], ['ברז ראשי', 'מתחת לכיור', 'מטבח', 'אן']);
  assert.equal((await call('ben', 'PUT', `/guide/${id}`, { title: 'ברז', body: 'בארון', area: '' })).status, 200);
  const [edited] = (await call('ann', 'GET', '/guide')).body.tips;
  assert.deepEqual([edited.title, edited.body, edited.area, edited.updated_by_name], ['ברז', 'בארון', null, 'בן']);
  assert.equal((await call('ben', 'DELETE', `/guide/${id}`)).status, 200);
  assert.deepEqual(await titles('ann'), []);
  assert.equal((await call('ben', 'DELETE', `/guide/${id}`)).status, 404);
});

test('another home cannot read, edit or remove a tip', async () => {
  const { body: { id } } = await call('ann', 'POST', '/guide', { title: 'פרטי', body: 'שלנו' });
  assert.deepEqual(await titles('zed'), []);
  assert.equal((await call('zed', 'PUT', `/guide/${id}`, { title: 'x', body: 'y' })).status, 404);
  assert.equal((await call('zed', 'DELETE', `/guide/${id}`)).status, 404);
  assert.deepEqual(await titles('ann'), ['פרטי']);
  assert.equal((await call('nobody', 'GET', '/guide')).status, 403);
  await call('ann', 'DELETE', `/guide/${id}`);
});

test('a room finds its own tips, with or without the leading ה', async () => {
  for (const [title, area] of [['כללי', ''], ['כיור', 'המטבח'], ['תנור', 'מטבח'], ['ספה', 'סלון']])
    assert.equal((await call('ann', 'POST', '/guide', { title, body: 'טקסט', area })).status, 201);
  assert.deepEqual((await titles('ann', 'מטבח')).sort(), ['כיור', 'תנור']);
  assert.deepEqual((await titles('ann', 'המטבח')).sort(), ['כיור', 'תנור']);
  assert.deepEqual(await titles('ann', 'מרפסת'), []);
  assert.equal((await titles('ann')).length, 4);
});

test('missing or malformed input is refused, and long text is cut to the limit', async () => {
  for (const body of [{}, { title: 'x' }, { body: 'x' }, { title: ' ', body: 'x' }, { title: ['x'], body: 'x' }])
    assert.equal((await call('zed', 'POST', '/guide', body)).status, 400);
  for (const id of ['abc', '0', '9999999999'])
    assert.equal((await call('zed', 'PUT', `/guide/${id}`, { title: 'x', body: 'y' })).status, 404);
  await call('zed', 'POST', '/guide', { title: 'א'.repeat(99), body: 'ב'.repeat(999), area: 'ג'.repeat(99) });
  const [tip] = (await call('zed', 'GET', '/guide')).body.tips;
  assert.deepEqual([tip.title.length, tip.body.length, tip.area.length], [60, 500, 40]);
});

test('a home holds up to 100 tips', async () => {
  const [{ id, household_id: hid }] = await sql`SELECT id, household_id FROM members WHERE user_id = ${`guide-zed-${run}`}`;
  await sql`INSERT INTO guide_tips (household_id, title, body, updated_by)
    SELECT ${hid}, 'טיפ', 'טקסט', ${id} FROM generate_series(1, 100 - (SELECT count(*) FROM guide_tips WHERE household_id = ${hid})::int)`;
  const r = await call('zed', 'POST', '/guide', { title: 'עוד', body: 'אחד' });
  assert.deepEqual([r.status, r.body.error], [409, 'full']);
});
