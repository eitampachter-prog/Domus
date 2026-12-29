// Vacation mode against the temporary Neon branch (see scripts/test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { neon } from '@neondatabase/serverless';
import { createApp } from '../src/app.js';
import { createAi } from '../src/ai.js';
import { standings } from '../src/monthly.js';

const sql = neon(process.env.DATABASE_URL);
const app = createApp({ sql, verify: async (token) => ({ id: token }), ai: createAi({}) });
const run = Date.now();

async function call(who, method, path, body) {
  const res = await app.request(path, { method, headers: { authorization: `Bearer away-${who}-${run}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}
const vacation = (who, until) => call(who, 'POST', '/api/pilot/vacation', { until });
const publish = (who, title) => call(who, 'POST', '/api/tasks', { title, category: 'other', complexity: 'low', noPhoto: true });

test('a vacation freezes the member, frees their claims, and ends', async () => {
  assert.equal((await call('ann', 'POST', '/api/households', { name: 'דירה', memberName: 'אן' })).status, 201);
  const { invite_code: code } = (await call('ann', 'GET', '/api/household')).body.household;
  assert.equal((await call('ben', 'POST', '/api/households/join', { code, member: 'new', name: 'בן' })).status, 200);
  const benId = (await call('ben', 'GET', '/api/me')).body.me.id;

  const first = (await publish('ann', 'ראשונה')).body.id;
  assert.equal((await call('ben', 'POST', `/api/tasks/${first}/claim`)).status, 200);

  assert.equal((await vacation('ben', '2000-01-01')).status, 400);
  assert.equal((await vacation('ben', '2099-12-31')).status, 200);
  assert.equal((await call('ann', 'GET', `/api/tasks/${first}`)).body.task.status, 'open');
  assert.equal((await call('ann', 'GET', '/api/dashboard')).body.away[benId], '2099-12-31');
  assert.equal((await call('ann', 'GET', '/api/household')).body.away[benId], '2099-12-31');

  const refused = await call('ben', 'POST', `/api/tasks/${first}/claim`);
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error, 'away');
  assert.equal((await publish('ben', 'שלי')).body.error, 'away');
  assert.equal((await publish('ann', 'שנייה')).status, 201);

  // Changing the date keeps one stretch; ending on the day it started leaves none.
  assert.equal((await vacation('ben', '2099-06-30')).status, 200);
  assert.equal((await sql`SELECT count(*)::int AS n FROM away_periods WHERE member_id = ${benId}`)[0].n, 1);
  assert.equal((await vacation('ben', null)).status, 200);
  assert.equal((await sql`SELECT count(*)::int AS n FROM away_periods WHERE member_id = ${benId}`)[0].n, 0);
  assert.deepEqual((await call('ann', 'GET', '/api/dashboard')).body.away, {});
  assert.equal((await call('ben', 'POST', `/api/tasks/${first}/claim`)).status, 200);
  const types = (await call('ann', 'GET', '/api/activity')).body.events.map((e) => e.type);
  for (const type of ['away', 'back', 'released']) assert.ok(types.includes(type), type);
});

test('a month on vacation brings neither the bonus nor the deficit', () => {
  const member = (id, extra = {}) => ({ id, name: id, is_admin: false, opening_balance: 0, joined: '2026-01', ...extra });
  const earned = [{ member_id: 'a', month: '2026-01', points: 30 }, { member_id: 'b', month: '2026-01', points: 20 }];
  const { members, last } = standings([member('a'), member('b'), member('c', { away: new Set(['2026-01']) })], earned, '2026-02');
  assert.deepEqual(last.losers.map((m) => m.id), ['b']);
  assert.equal(members.find((m) => m.id === 'c').carry, 0);
});

test('with every other member away, a chore waiting for review is approved by itself', async () => {
  assert.equal((await call('dan', 'POST', '/api/households', { name: 'דירה', memberName: 'דן' })).status, 201);
  const { invite_code: code } = (await call('dan', 'GET', '/api/household')).body.household;
  assert.equal((await call('eve', 'POST', '/api/households/join', { code, member: 'new', name: 'עדי' })).status, 200);

  // A chore with no before photo always goes to a reviewer.
  const submit = async (title) => {
    const id = (await publish('dan', title)).body.id;
    assert.equal((await call('eve', 'POST', `/api/tasks/${id}/claim`)).status, 200);
    const res = await app.request('/api/photos', { method: 'POST', headers: { authorization: `Bearer away-eve-${run}` },
      body: Buffer.from([0xff, 0xd8, 0xff, ...Buffer.from(`${title}-${run}`)]) });
    const { id: photoId } = await res.json();
    return { id, result: (await call('eve', 'POST', `/api/tasks/${id}/submit`, { photoId })).body };
  };

  const waiting = await submit('ממתינה');
  assert.equal(waiting.result.verdict, 'uncertain');
  assert.equal((await call('eve', 'GET', `/api/tasks/${waiting.id}`)).body.task.status, 'needs_review');

  // The reviewer leaves on vacation: the waiting chore is approved, and so is the next one at once.
  assert.equal((await vacation('dan', '2099-12-31')).status, 200);
  assert.equal((await call('eve', 'GET', '/api/dashboard')).status, 200);
  assert.equal((await call('eve', 'GET', `/api/tasks/${waiting.id}`)).body.task.status, 'completed');
  assert.equal((await vacation('dan', null)).status, 200);
  const second = (await publish('dan', 'שנייה')).body.id;
  assert.equal((await call('eve', 'POST', `/api/tasks/${second}/claim`)).status, 200);
  assert.equal((await vacation('dan', '2099-12-31')).status, 200);
  const res = await app.request('/api/photos', { method: 'POST', headers: { authorization: `Bearer away-eve-${run}` },
    body: Buffer.from([0xff, 0xd8, 0xff, ...Buffer.from(`second-${run}`)]) });
  const { id: photoId } = await res.json();
  assert.equal((await call('eve', 'POST', `/api/tasks/${second}/submit`, { photoId })).body.verdict, 'approved');
  assert.equal((await call('eve', 'GET', '/api/ledger')).body.entries.length, 2);
});
