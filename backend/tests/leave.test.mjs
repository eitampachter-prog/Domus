// Leaving a home and deleting an account. Runs against the same temporary database as api.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { createApp } from '../src/app.js';
import { createAi } from '../src/ai.js';
import { standings } from '../src/monthly.js';

const sql = neon(process.env.DATABASE_URL);
const run = `leave${Date.now()}`;
const uid = (who) => `u:${who}-${run}`;
const verdict = (value) => createApp({
  sql, verify: async (token) => ({ id: token }), platformAdmins: new Set([uid('boss')]),
  ai: { demo: false, analyze: createAi({}).analyze, verify: async () => ({ verdict: value, reason: 'סיבת הבדיקה' }) },
});
const approves = verdict('approved'), unsure = verdict('uncertain'), refuses = verdict('rejected');

async function call(who, method, path, body, app = approves) {
  const raw = Buffer.isBuffer(body);
  const res = await app.request(path, { method,
    headers: { authorization: `Bearer ${uid(who)}`, ...(body && !raw && { 'content-type': 'application/json' }) },
    body: raw ? body : body && JSON.stringify(body) });
  return { status: res.status, body: (res.headers.get('content-type') ?? '').includes('json') ? await res.json() : null };
}
const ok = async (...args) => {
  const r = await call(...args);
  assert.ok(r.status < 300, `${args.slice(0, 3).join(' ')}: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
};
const photo = async (who) => (await ok(who, 'POST', '/api/photos', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(4000)]))).id;
let count = 0;
async function chore(who, extra = {}) {
  const photoId = await photo(who);
  const { category, complexity } = await ok(who, 'POST', '/api/ai/analyze', { photoId });
  return (await ok(who, 'POST', '/api/tasks', { title: `מטלה ${++count}`, category, complexity, photoId, ...extra })).id;
}
const claim = (who, id) => ok(who, 'POST', `/api/tasks/${id}/claim`);
const submit = async (who, id, app) => ok(who, 'POST', `/api/tasks/${id}/submit`, { photoId: await photo(who) }, app);
const get = async (who, id) => (await ok(who, 'GET', `/api/tasks/${id}`)).task;
const row = async (id) => (await sql`SELECT * FROM tasks WHERE id = ${id}`)[0];

// The first name opens the home and manages it. Returns the invite code and each person's member id.
async function home(...people) {
  await ok(people[0], 'POST', '/api/households', { name: 'דירה', memberName: people[0] });
  const { household } = await ok(people[0], 'GET', '/api/household');
  for (const who of people.slice(1)) await ok(who, 'POST', '/api/households/join', { code: household.invite_code, member: 'new', name: who });
  const { members } = await ok(people[0], 'GET', '/api/household');
  return { hid: household.id, code: household.invite_code, id: Object.fromEntries(members.map((m) => [m.name, m.id])) };
}

test('leaving returns open work to the board, hands the home over and keeps what was finished', async () => {
  const h = await home('a1', 'a2', 'a3');
  const done = await chore('a2');
  await claim('a1', done);
  await submit('a1', done);
  const claimed = await chore('a2');
  await claim('a1', claimed);
  const refused = await chore('a2');
  await claim('a1', refused);
  await submit('a1', refused, refuses);
  const waiting = await chore('a2');
  await claim('a1', waiting);
  await submit('a1', waiting, unsure);
  const published = await chore('a1');
  const helped = await chore('a1');
  await claim('a2', helped);
  const before = await ok('a2', 'GET', '/api/dashboard');

  assert.deepEqual(await ok('a1', 'POST', '/api/household/leave'), { outcome: 'left' });
  assert.deepEqual(await ok('a1', 'GET', '/api/me'), { me: null });
  assert.equal((await call('a1', 'GET', '/api/dashboard')).status, 403);
  assert.equal((await call('a1', 'POST', '/api/household/leave')).status, 403);

  const after = await ok('a2', 'GET', '/api/household');
  assert.deepEqual(after.members.map((m) => [m.name, m.is_admin]), [['a2', true], ['a3', false]]);
  assert.equal((await call('a2', 'GET', `/api/members/${h.id.a1}`)).status, 404);
  for (const id of [claimed, refused]) {
    const t = await row(id);
    assert.deepEqual([t.status, t.claimed_by, t.after_photo_id, t.verdict_note], ['open', null, null, null]);
  }
  assert.equal((await get('a2', done)).status, 'completed');
  assert.equal((await get('a2', waiting)).status, 'needs_review');

  // The others keep their scores, and the leaver is out of this month's board.
  const board = await ok('a2', 'GET', '/api/dashboard');
  const score = (d) => Object.fromEntries(d.members.filter((m) => m.name !== 'a1').map((m) => [m.name, m.balance]));
  assert.deepEqual(score(board), score(before));
  assert.ok(!board.members.some((m) => m.name === 'a1'));
  assert.ok(board.events.some((e) => e.type === 'left_home') && board.events.some((e) => e.type === 'became_admin'));

  // Nobody can take over the place of the person who left.
  const preview = await ok('new', 'GET', `/api/households/preview?code=${h.code}`);
  assert.deepEqual(preview.free, []);
  assert.equal((await call('new', 'POST', '/api/households/join', { code: h.code, member: h.id.a1 })).status, 409);

  // Their chores stay. Anyone may take an unclaimed one off the board, and only that.
  assert.equal((await get('a2', published)).publisher_left, true);
  assert.equal((await call('a3', 'POST', `/api/tasks/${helped}/cancel`)).status, 409);
  assert.equal((await call('a3', 'POST', `/api/tasks/${claimed}/cancel`)).status, 409);
  await ok('a3', 'POST', `/api/tasks/${published}/cancel`);

  // Rejected work of someone who left goes back to the board, not to them.
  await ok('a2', 'POST', `/api/tasks/${waiting}/review`, { decision: 'reject' });
  assert.deepEqual([(await row(waiting)).status, (await row(waiting)).claimed_by], ['open', null]);
  await claim('a3', waiting);

  // Coming back starts afresh, with a new place in the home.
  await ok('a1', 'POST', '/api/households/join', { code: h.code, member: 'new', name: 'a1' });
  const back = (await ok('a1', 'GET', '/api/household')).members.find((m) => m.name === 'a1');
  assert.notEqual(back.id, h.id.a1);
  assert.equal(back.is_admin, false);
});

test('a dispute about work of someone who left can still be decided', async () => {
  await home('b1', 'b2', 'b3');
  const id = await chore('b2');
  await claim('b1', id);
  await submit('b1', id);
  await ok('b2', 'POST', `/api/tasks/${id}/dispute`, { note: 'לא נקי' });
  await ok('b1', 'POST', '/api/household/leave');
  await ok('b3', 'POST', `/api/tasks/${id}/review`, { decision: 'reject' });
  assert.deepEqual([(await row(id)).status, (await row(id)).claimed_by], ['open', null]);
  assert.equal((await sql`SELECT 1 FROM points_ledger WHERE task_id = ${id}`).length, 0);
});

test('a dispute with nobody left to decide it ends with the earlier approval', async () => {
  await home('c1', 'c2', 'c3');
  const id = await chore('c2');
  await claim('c1', id);
  await submit('c1', id);
  await ok('c2', 'POST', `/api/tasks/${id}/dispute`, { note: 'לא נקי' });
  await ok('c3', 'POST', '/api/household/leave');
  const t = await row(id);
  assert.deepEqual([t.status, t.disputed_by, t.arbiter_id], ['completed', null, null]);
  assert.equal((await sql`SELECT 1 FROM points_ledger WHERE task_id = ${id}`).length, 1);
});

test('leaving while helping, voting and on vacation leaves nothing behind', async () => {
  const h = await home('d1', 'd2', 'd3');
  const shared = await chore('d1');
  await claim('d2', shared);
  await ok('d2', 'PUT', `/api/tasks/${shared}/share`, { sharing: true });
  await ok('d3', 'POST', `/api/tasks/${shared}/join`);
  const voted = await chore('d1');
  await ok('d3', 'POST', `/api/tasks/${voted}/vote`, { vote: 1 });
  const until = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
  await ok('d3', 'POST', '/api/pilot/vacation', { until });
  await sql`INSERT INTO subscriptions(endpoint, member_id, keys) VALUES (${`https://x/${run}`}, ${h.id.d3}, '{}')`;
  await sql`UPDATE away_periods SET starts = starts - 5 WHERE member_id = ${h.id.d3}`;

  await ok('d3', 'POST', '/api/household/leave');
  assert.deepEqual((await row(shared)).helpers, []);
  assert.deepEqual((await row(voted)).votes, {});
  assert.deepEqual((await ok('d1', 'GET', '/api/household')).away, {});
  const [away] = await sql`SELECT ends < (now() AT TIME ZONE 'Asia/Jerusalem')::date AS over FROM away_periods WHERE member_id = ${h.id.d3}`;
  assert.equal(away.over, true);
  assert.equal((await sql`SELECT 1 FROM subscriptions WHERE member_id = ${h.id.d3}`).length, 0);
});

test('task sharing sets the target once per change and rejects the legacy POST', async () => {
  await home('share-owner', 'share-performer', 'share-helper');
  const id = await chore('share-owner');
  const path = `/api/tasks/${id}`;
  const share = `${path}/share`;
  await claim('share-performer', id);
  assert.equal((await get('share-performer', id)).sharing, false);

  const legacy = await approves.request(share, {
    method: 'POST', headers: { authorization: `Bearer ${uid('share-performer')}` },
  });
  assert.equal(legacy.status, 405);
  assert.equal(legacy.headers.get('allow'), 'PUT');
  assert.equal((await get('share-performer', id)).sharing, false);
  assert.equal((await call('share-performer', 'PUT', share, { sharing: 'false' })).status, 400);

  const events = () => sql`SELECT id FROM events WHERE task_id = ${id} AND type = 'shared'`;
  assert.equal((await events()).length, 0);
  for (const sharing of [true, false]) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await call('share-performer', 'PUT', share, { sharing });
      assert.equal(result.status, 200);
      assert.equal(result.body.task.sharing, sharing);
      assert.equal((await get('share-performer', id)).sharing, sharing);
      assert.equal((await events()).length, sharing ? 1 : 2);
    }
    if (sharing) await ok('share-helper', 'POST', `${path}/join`);
  }
  assert.equal((await get('share-performer', id)).helpers.length, 1);
});

test('when the last person with an account leaves, the home and all its content are deleted', async () => {
  const h = await home('e1', 'e2');
  await sql`INSERT INTO members (id, name, household_id) VALUES (${`dan-${run}`}, 'דן', ${h.hid})`;
  const id = await chore('e1', { repeatDays: 7 });
  await claim('e2', id);
  await submit('e2', id);
  await ok('e1', 'POST', '/api/guide', { title: 'ברז', body: 'מתחת לכיור' });
  await ok('e2', 'PUT', '/api/me/picture', { photoId: await photo('e2') });
  await ok('e1', 'PUT', '/api/household/picture', { photoId: await photo('e1') });
  assert.equal((await ok('e2', 'POST', '/api/household/leave')).outcome, 'left');
  assert.equal((await ok('e1', 'POST', '/api/household/leave')).outcome, 'closed');
  const [left] = await sql`SELECT (SELECT count(*) FROM households WHERE id = ${h.hid})::int + (SELECT count(*) FROM members WHERE household_id = ${h.hid})::int
    + (SELECT count(*) FROM tasks WHERE household_id = ${h.hid})::int + (SELECT count(*) FROM photos WHERE household_id = ${h.hid})::int
    + (SELECT count(*) FROM events WHERE household_id = ${h.hid})::int + (SELECT count(*) FROM guide_tips WHERE household_id = ${h.hid})::int AS n`;
  assert.equal(left.n, 0);
  // Leaving is not deleting: both can still open another home.
  await home('e1');
});

test('deleting an account removes the name, photos and notes, also from a home left earlier', async () => {
  const first = await home('f2', 'f1');
  const old = await chore('f1');
  await ok('f1', 'POST', `/api/tasks/${old}/note`, { note: 'הערה מהבית הקודם' });
  await ok('f1', 'POST', '/api/household/leave');

  const h = await home('g2', 'f1', 'g3');
  const published = await chore('f1');
  const done = await chore('g2');
  await claim('f1', done);
  await submit('f1', done);
  const waiting = await chore('g2');
  await claim('f1', waiting);
  await submit('f1', waiting, unsure);
  const reviewed = await chore('g2');
  await claim('g3', reviewed);
  await submit('g3', reviewed, unsure);
  await ok('f1', 'POST', `/api/tasks/${reviewed}/review`, { decision: 'approve', note: 'מילים שכתבתי' });
  await ok('f1', 'POST', `/api/tasks/${reviewed}/note`, { note: 'עוד מילים' });
  await ok('f1', 'PUT', '/api/me/picture', { photoId: await photo('f1') });
  const others = await photo('g2');
  const before = await ok('g2', 'GET', '/api/dashboard');

  assert.deepEqual(await ok('f1', 'DELETE', '/api/me'), { outcome: 'left' });

  const ids = [first.id.f1, h.id.f1];
  const people = await sql`SELECT name, user_id, former_user_id, avatar_photo_id, preferences FROM members WHERE id = ANY(${ids})`;
  assert.equal(people.length, 2);
  for (const p of people) assert.deepEqual(p, { name: 'שותף לשעבר', user_id: null, former_user_id: null, avatar_photo_id: null, preferences: {} });
  assert.equal((await sql`SELECT 1 FROM photos WHERE uploaded_by = ANY(${ids})`).length, 0);
  assert.equal((await sql`SELECT 1 FROM submissions WHERE member_id = ANY(${ids})`).length, 0);
  assert.equal((await sql`SELECT 1 FROM events WHERE member_id = ANY(${ids}) AND note IS NOT NULL`).length, 0);
  assert.equal((await sql`SELECT 1 FROM visitors WHERE uid = ${uid('f1')}`).length, 0);
  assert.equal((await sql`SELECT 1 FROM photos WHERE id = ${others}`).length, 1);

  assert.deepEqual([(await row(reviewed)).arbiter_note, (await row(reviewed)).verdict_note], [null, 'אושר בבדיקה אנושית']);
  assert.equal((await row(waiting)).status, 'open');
  assert.equal((await get('g2', published)).published_by_name, 'שותף לשעבר');
  assert.equal((await get('g2', done)).status, 'completed');
  const after = await ok('g2', 'GET', '/api/dashboard');
  const mine = (d) => d.members.find((m) => m.name === 'g3').balance;
  assert.equal(mine(after), mine(before));
  // Every screen that shows the old chores still loads.
  for (const path of ['activity', 'ledger', 'tasks', 'tasks/recent', 'review', 'guide', 'pilot']) await ok('g2', 'GET', `/api/${path}`);
  await claim('g3', published);
  await submit('g3', published, unsure);
});

test('the team sees which logins to remove, and a person who came back is taken off the list', async () => {
  // Someone who signed up and never joined a home can delete too.
  assert.deepEqual(await ok('solo', 'DELETE', '/api/me'), { outcome: 'none' });
  assert.deepEqual(await ok('solo', 'DELETE', '/api/me'), { outcome: 'none' });
  await ok('undecided', 'DELETE', '/api/me');
  const waiting = async () => (await ok('boss', 'GET', '/api/admin')).deletions.map((d) => d.uid).filter((x) => x.endsWith(run));
  assert.ok((await waiting()).includes(uid('solo')) && (await waiting()).includes(uid('undecided')));
  await home('undecided');
  assert.ok(!(await waiting()).includes(uid('undecided')));

  assert.equal((await call('solo', 'POST', '/api/admin/login-removed', { id: uid('solo') })).status, 403);
  await ok('boss', 'POST', '/api/admin/login-removed', { id: uid('solo') });
  assert.equal((await call('boss', 'POST', '/api/admin/login-removed', { id: uid('solo') })).status, 409);
  assert.ok(!(await waiting()).includes(uid('solo')));
  assert.equal((await sql`SELECT 1 FROM admin_log WHERE target LIKE ${`%${uid('solo')}%`}`).length, 0);
});

test('someone who left still counts in the months they finished', () => {
  const member = (id, extra) => ({ id, name: id, is_admin: false, opening_balance: 0, joined: '2026-01', ...extra });
  const earned = [{ member_id: 'a', month: '2026-01', points: 30 }, { member_id: 'b', month: '2026-01', points: 20 },
    { member_id: 'c', month: '2026-01', points: 10 }, { member_id: 'a', month: '2026-02', points: 50 }, { member_id: 'c', month: '2026-02', points: 5 }];
  const stayed = standings([member('a'), member('b'), member('c')], earned, '2026-02');
  const left = standings([member('a', { left: '2026-02' }), member('b'), member('c')], earned, '2026-02');
  assert.deepEqual(left.history, stayed.history);
  assert.deepEqual(left.last, stayed.last);
  assert.deepEqual(left.members.map((m) => [m.id, m.balance]), [['b', 0], ['c', -5]]);
  // The month they left in is decided between those who stayed.
  const next = standings([member('a', { left: '2026-02' }), member('b'), member('c')], earned, '2026-03');
  assert.deepEqual([next.last.winners[0].id, next.last.losers[0].id], ['b', 'c']);
});
