import { operations } from '../src/operations.js';
// API tests against a temporary Neon branch (see scripts/test.mjs). Identity is faked at the
// token boundary; everything else, including SQL, runs for real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { createApp } from '../src/app.js';
import { createAi } from '../src/ai.js';

const sql = neon(process.env.DATABASE_URL);
const verify = async (token) => {
  if (!token.startsWith('u:')) throw new Error('bad token');
  return { id: token };
};
const app = createApp({ sql, verify, ai: createAi({}) });
const run = Date.now();

async function call(who, method, path, body, application = app) {
  const headers = who ? { authorization: `Bearer u:${who}-${run}` } : {};
  let payload;
  if (Buffer.isBuffer(body)) payload = body;
  else if (body !== undefined) { payload = JSON.stringify(body); headers['content-type'] = 'application/json'; }
  const res = await application.request(path, { method, headers, body: payload });
  const type = res.headers.get('content-type') ?? '';
  return { status: res.status, body: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()), type };
}

const jpeg = (size = 5000) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(size)]);
async function photoFor(who, bytes = jpeg()) {
  const r = await call(who, 'POST', '/api/photos', bytes);
  assert.equal(r.status, 201);
  return r.body.id;
}

// Two households: "a" (ann, ben, cal) and "z" (zed) to prove households stay apart.
let task = 0;
async function newTask(who, extra = {}) {
  const photoId = await photoFor(who);
  const analysis = await call(who, 'POST', '/api/ai/analyze', { photoId });
  const r = await call(who, 'POST', '/api/tasks', { title: `בדיקה ${++task}`, category: analysis.body.category, complexity: analysis.body.complexity, photoId, ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.id;
}

test('signed-out and bad tokens are rejected', async () => {
  assert.equal((await call(null, 'GET', '/api/me')).status, 401);
  const res = await app.request('/api/me', { headers: { authorization: 'Bearer nope' } });
  assert.equal(res.status, 401);
  assert.equal((await app.request('/health')).status, 200);
});

test('a user with no household cannot use household routes', async () => {
  assert.equal((await call('lonely', 'GET', '/api/dashboard')).status, 403);
  assert.deepEqual((await call('lonely', 'GET', '/api/me')).body, { me: null });
});

let code;
test('create a household, join it by code, and keep one account per member', async () => {
  assert.equal((await call('ann', 'POST', '/api/households', { name: 'דירה', memberName: 'אן' })).status, 201);
  assert.equal((await call('ann', 'POST', '/api/households', { name: 'עוד', memberName: 'אן' })).status, 409);
  assert.equal((await call('zed', 'POST', '/api/households', { name: 'אחרת', memberName: 'זד' })).status, 201);
  const home = (await call('ann', 'GET', '/api/household')).body;
  code = home.household.invite_code;
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal((await call('ben', 'POST', '/api/households/join', { code: 'WRONG1', member: 'new', name: 'בן' })).status, 404);
  assert.equal((await call('ben', 'POST', '/api/households/join', { code: code.toLowerCase(), member: 'new', name: 'בן' })).status, 200);
  assert.equal((await call('cal', 'POST', '/api/households/join', { code, member: 'new', name: 'קל' })).status, 200);
  assert.equal((await call('ben', 'POST', '/api/households/join', { code, member: 'new', name: 'בן' })).status, 409);
  assert.equal((await call('ann', 'GET', '/api/household')).body.members.length, 3);
});

test('a keyed photo-free publish replays its result and records one published event', async () => {
  const requestKey = randomUUID();
  const title = `Keyed publish ${requestKey}`;
  const input = { title, category: 'shopping', complexity: 'medium', noPhoto: true, requestKey };
  const publish = (body) => call('ann', 'POST', '/api/tasks', body);
  const results = await Promise.all([publish(input), publish(input)]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 201]);
  const { id } = results[0].body;
  assert.ok(id);
  assert.equal(results[1].body.id, id);

  const replay = await publish({ ...input, title: ` ${title} `, confirmDuplicate: id });
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.body, { id });
  const conflict = await publish({ ...input, complexity: 'high' });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.error, 'request_key_conflict');
  assert.deepEqual(await sql`SELECT id FROM tasks WHERE title = ${title}`, [{ id }]);
  assert.deepEqual(await sql`SELECT type FROM events WHERE task_id = ${id}`, [{ type: 'published' }]);
});

test('a roommate profile shows name, join date and their own actions, to the same home only', async () => {
  const { members } = (await call('ann', 'GET', '/api/household')).body;
  const ben = members.find((m) => m.name === 'בן');
  const r = await call('ann', 'GET', `/api/members/${ben.id}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.member.name, 'בן');
  assert.ok(Date.parse(r.body.member.created_at));
  assert.deepEqual(r.body.events, []);
  assert.equal((await call('zed', 'GET', `/api/members/${ben.id}`)).status, 404);
});

test('only an admin rotates the invite code', async () => {
  assert.equal((await call('ben', 'POST', '/api/household/rotate-code')).status, 403);
  assert.equal((await call('ann', 'POST', '/api/household/rotate-code')).status, 200);
  assert.notEqual((await call('ann', 'GET', '/api/household')).body.household.invite_code, code);
});

test('photos: only real images, size-limited, and private to the household', async () => {
  assert.equal((await call('ann', 'POST', '/api/photos', Buffer.from('<svg onload=alert(1)>'))).status, 415);
  assert.equal((await call('ann', 'POST', '/api/photos', Buffer.concat([jpeg(), Buffer.alloc(2.1 * 1024 * 1024)]))).status, 413);
  const id = await photoFor('ann');
  const mine = await call('ben', 'GET', `/api/photos/${id}`);
  assert.equal(mine.status, 200);
  assert.equal(mine.type, 'image/jpeg');
  assert.equal((await call('zed', 'GET', `/api/photos/${id}`)).status, 404);
  assert.equal((await call('ann', 'GET', '/api/photos/not-a-uuid')).status, 404);
});

test('publishing: points come from the table; the suggestion can move one level only', async () => {
  const photoId = await photoFor('ann');
  const a = (await call('ann', 'POST', '/api/ai/analyze', { photoId })).body;
  assert.equal(a.demo, true);
  const far = a.complexity === 'low' ? 'high' : a.complexity === 'high' ? 'low' : null;
  if (far) assert.equal((await call('ann', 'POST', '/api/tasks', { title: 'x', category: a.category, complexity: far, photoId })).status, 400);
  const ok = await call('ann', 'POST', '/api/tasks', { title: 'כיור', category: 'cleaning', complexity: a.complexity === 'high' ? 'medium' : a.complexity, photoId });
  assert.equal(ok.status, 201);
  const t = (await call('ann', 'GET', `/api/tasks/${ok.body.id}`)).body.task;
  assert.equal(t.points, { low: 10, medium: 20, high: 35 }[t.complexity]);
  assert.equal((await call('ann', 'POST', '/api/tasks', { title: 'again', category: 'cleaning', complexity: t.complexity, photoId })).status, 400);
  assert.equal((await call('ann', 'POST', '/api/tasks', { title: '', category: 'cleaning', complexity: 'low', photoId: await photoFor('ann') })).status, 400);
  assert.equal((await call('ann', 'POST', '/api/tasks', { title: 'x', category: 'cleaning', complexity: 'low' })).status, 400);
});

test('photo descriptions reach the household and never stand in for the AI estimate', async () => {
  const id = await newTask('ann', { photoAlt: '  כיור מלא בכלים ' + 'א'.repeat(300) });
  let t = (await call('cal', 'GET', `/api/tasks/${id}`)).body.task;
  assert.match(t.before_alt, /^כיור מלא בכלים/);
  assert.equal(t.before_alt.length, 200);
  assert.equal(t.after_alt, null);
  assert.equal(t.status, 'open');
  await call('ben', 'POST', `/api/tasks/${id}/claim`);
  // A blurry photo is described too, but goes back to its uploader unattached.
  const blurry = await photoFor('ben', jpeg(100));
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: blurry, photoAlt: 'מטושטש' })).body.verdict, 'retake');
  const publish = await call('ben', 'POST', '/api/tasks', { title: 'x', category: 'cleaning', complexity: 'low', photoId: blurry });
  assert.equal(publish.body.error, 'analysis_required');
  const done = await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben'), photoAlt: 'כיור ריק' });
  assert.equal(done.body.task.after_alt, 'כיור ריק');
  // The description is optional.
  t = (await call('ann', 'GET', `/api/tasks/${await newTask('ann')}`)).body.task;
  assert.equal(t.before_alt, null);
});

test('a photo that skipped the AI estimate cannot be published, so points cannot be inflated', async () => {
  const photoId = await photoFor('ann');
  const r = await call('ann', 'POST', '/api/tasks', { title: 'x', category: 'maintenance', complexity: 'high', photoId });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'analysis_required');
});

test('a Before photo the AI cannot read asks for a retake and cannot be published', async () => {
  const tiny = await photoFor('ann', jpeg(200));
  const r = await call('ann', 'POST', '/api/ai/analyze', { photoId: tiny });
  assert.equal(r.status, 200);
  assert.equal(r.body.retake, true);
  assert.ok(r.body.reason);
  assert.equal(r.body.points, undefined);
  const publish = await call('ann', 'POST', '/api/tasks', { title: 'x', category: 'cleaning', complexity: 'low', photoId: tiny });
  assert.equal(publish.status, 400);
  assert.equal(publish.body.error, 'retake_required');
  // A real model that reports an unreadable photo goes the same way; a retaken photo then works.
  const unclear = createApp({ sql, verify, ai: { demo: false, analyze: async () => ({ retake: true, reason: 'חשוך מדי' }), verify: async () => ({}) } });
  const dark = await photoFor('ann');
  assert.deepEqual((await call('ann', 'POST', '/api/ai/analyze', { photoId: dark }, unclear)).body, { retake: true, reason: 'חשוך מדי', demo: false });
  assert.equal((await call('ann', 'POST', '/api/tasks', { title: 'x', category: 'cleaning', complexity: 'low', photoId: dark })).body.error, 'retake_required');
  await newTask('ann');
});

test('unrelated photos are not published, cost no second AI call, and pause the AI after five', async () => {
  let calls = 0;
  const strict = createApp({ sql, verify, ai: { demo: false,
    analyze: async () => { calls++; return { retake: true, unrelated: true, reason: 'לא מטלה', demo: false }; },
    verify: async () => { calls++; return { verdict: 'retake', unrelated: true, reason: 'לא קשור', demo: false }; } } });
  const analyze = async (photoId) => call('una', 'POST', '/api/ai/analyze', { photoId }, strict);
  assert.equal((await call('una', 'POST', '/api/households', { name: 'בית בדיקה', memberName: 'אונה' })).status, 201);
  const code = (await call('una', 'GET', '/api/household')).body.household.invite_code;
  assert.equal((await call('dov', 'POST', '/api/households/join', { code, member: 'new', name: 'דב' })).status, 200);

  // A chore whose After photo is unrelated goes back to the person who took it, with no points.
  const id = await newTask('dov');
  assert.equal((await call('una', 'POST', `/api/tasks/${id}/claim`)).status, 200);
  const after = await call('una', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('una') }, strict);
  assert.deepEqual([after.body.verdict, after.body.task.status], ['retake', 'claimed']);

  const first = await photoFor('una');
  assert.deepEqual((await analyze(first)).body, { retake: true, unrelated: true, reason: 'לא מטלה', demo: false });
  assert.equal((await call('una', 'POST', '/api/tasks', { title: 'x', category: 'other', complexity: 'low', photoId: first })).body.error, 'not_a_chore');
  assert.equal(calls, 2);
  assert.equal((await analyze(first)).body.unrelated, true);
  assert.equal(calls, 2, 'the same photo is not sent to the AI again');

  for (let i = 0; i < 3; i++) assert.equal((await analyze(await photoFor('una'))).status, 200);
  assert.equal(calls, 5);
  const paused = await analyze(await photoFor('una'));
  assert.deepEqual([paused.status, paused.body.error], [429, 'ai_paused']);
  const submit = await call('una', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('una') }, strict);
  assert.deepEqual([submit.status, submit.body.error], [429, 'ai_paused']);
  assert.equal(calls, 5, 'a paused member does not reach the AI');
  assert.equal((await call('una', 'GET', `/api/tasks/${id}`)).body.task.status, 'claimed');

  // Only that member is paused, and only until the hour passes.
  await newTask('dov');
  await sql`UPDATE photos SET created_at = now() - interval '61 minutes' WHERE uploaded_by = (SELECT id FROM members WHERE user_id = ${`u:una-${run}`})`;
  await newTask('una');
});

test('households never see each other', async () => {
  const id = await newTask('ann');
  assert.equal((await call('zed', 'GET', `/api/tasks/${id}`)).status, 404);
  assert.equal((await call('zed', 'POST', `/api/tasks/${id}/claim`)).status, 409);
  assert.equal((await call('zed', 'GET', '/api/tasks')).body.tasks.length, 0);
});

test('claiming: not your own, only once, and two at once give one winner', async () => {
  const id = await newTask('ann');
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/claim`)).status, 409);
  const results = await Promise.all([call('ben', 'POST', `/api/tasks/${id}/claim`), call('cal', 'POST', `/api/tasks/${id}/claim`)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
});

test('the dev-only switch lets a publisher claim their own chore, and nothing else changes', async () => {
  const solo = createApp({ sql, verify, ai: createAi({}), allowSelfClaim: true });
  const id = await newTask('ann');
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/claim`)).status, 409); // normal app: still refused
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/claim`, undefined, solo)).status, 200);
  assert.equal((await call('ann', 'GET', `/api/tasks/${id}`, undefined, solo)).body.selfClaim, true);
  assert.equal((await call('ann', 'GET', `/api/tasks/${id}`)).body.selfClaim, false);
  assert.equal((await call('zed', 'POST', `/api/tasks/${id}/claim`, undefined, solo)).status, 409); // other household, and already claimed
});

test('release and cancel follow ownership', async () => {
  const id = await newTask('ann');
  await call('ben', 'POST', `/api/tasks/${id}/claim`);
  assert.equal((await call('cal', 'POST', `/api/tasks/${id}/release`)).status, 409);
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/release`)).status, 200);
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/cancel`)).status, 409);
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/cancel`)).status, 200);
  assert.equal((await call('cal', 'POST', `/api/tasks/${id}/claim`)).status, 409);
});

test('notes: a blank note is refused, housemates see the note in the task, outsiders get 404', async () => {
  const id = await newTask('ann');
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/note`, { note: '   ' })).status, 400);
  assert.equal((await call('zed', 'POST', `/api/tasks/${id}/note`, { note: 'שלום' })).status, 404);
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/note`, { note: 'הכלי במרפסת' })).status, 200);
  const { body } = await call('ann', 'GET', `/api/tasks/${id}`);
  assert.ok(body.events.some((e) => e.type === 'note' && e.note === 'הכלי במרפסת' && e.member_name));
});

const balanceOf = async (who) =>(await call(who, 'GET', '/api/ledger')).body.balance;

test('verified completion credits the points once', async () => {
  const id = await newTask('ann');
  const points = (await call('ann', 'GET', `/api/tasks/${id}`)).body.task.points;
  await call('ben', 'POST', `/api/tasks/${id}/claim`);
  const before = await balanceOf('ben');
  assert.equal((await call('cal', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('cal') })).status, 409);
  const done = await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben') });
  assert.equal(done.body.verdict, 'approved');
  assert.equal(done.body.karma.to - done.body.karma.from, done.body.task.points);
  assert.equal(done.body.task.status, 'completed');
  assert.equal(await balanceOf('ben'), before + points);
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben') })).status, 409);
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })).status, 409);
  assert.equal(await balanceOf('ben'), before + points);
});

test('a blurry photo asks for a retake and credits nothing', async () => {
  const id = await newTask('ann');
  await call('ben', 'POST', `/api/tasks/${id}/claim`);
  const before = await balanceOf('ben');
  const r = await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben', jpeg(100)) });
  assert.equal(r.body.verdict, 'retake');
  assert.equal(r.body.task.status, 'claimed');
  assert.equal(await balanceOf('ben'), before);
});

test('rejected, appeal, then another member decides', async () => {
  const id = await newTask('ann');
  await call('ben', 'POST', `/api/tasks/${id}/claim`);
  const same = jpeg();
  const beforeId = (await call('ben', 'GET', `/api/tasks/${id}`)).body.task.before_photo_id;
  const identical = Buffer.from((await call('ben', 'GET', `/api/photos/${beforeId}`)).body);
  const rejected = await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben', identical) });
  assert.equal(rejected.body.verdict, 'rejected');
  assert.equal((await call('cal', 'POST', `/api/tasks/${id}/appeal`)).status, 409);
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/appeal`, { note: '  בדקו את הרצפה  ' })).status, 200);
  const detail = await call('cal', 'GET', `/api/tasks/${id}`);
  assert.equal(detail.body.events.find(e => e.type === 'appealed').note, 'בדקו את הרצפה');
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/appeal`)).status, 409);
  assert.equal((await call('ben', 'GET', '/api/review')).body.tasks.length, 0);
  assert.equal((await call('cal', 'GET', '/api/review')).body.tasks.some((t) => t.id === id), true);
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })).status, 409);
  assert.equal((await call('zed', 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })).status, 404);
  // The publisher is a party to the dispute, so cal is the arbiter and ann can neither see nor decide it.
  const disputed = (await call('ann', 'GET', `/api/tasks/${id}`)).body.task;
  assert.equal(disputed.arbiter_name, 'קל');
  assert.equal((await call('ann', 'GET', '/api/review')).body.tasks.some((t) => t.id === id), false);
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })).status, 403);
  assert.equal((await call('ann', 'GET', `/api/tasks/${id}`)).body.events.some((e) => e.type === 'arbiter_assigned' && e.member_name === 'קל'), true);
  const points = (await call('ann', 'GET', `/api/tasks/${id}`)).body.task.points;
  const before = await balanceOf('ben');
  assert.equal((await call('cal', 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })).status, 200);
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })).status, 409);
  assert.equal(await balanceOf('ben'), before + points);
  void same;
});

test('a rejected review ends the appeal and awards nothing', async () => {
  const id = await newTask('ann');
  await call('ben', 'POST', `/api/tasks/${id}/claim`);
  const beforeId = (await call('ben', 'GET', `/api/tasks/${id}`)).body.task.before_photo_id;
  const identical = Buffer.from((await call('ben', 'GET', `/api/photos/${beforeId}`)).body);
  await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben', identical) });
  await call('ben', 'POST', `/api/tasks/${id}/appeal`);
  const before = await balanceOf('ben');
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/review`, { decision: 'reject' })).status, 403);
  const decided = await call('cal', 'POST', `/api/tasks/${id}/review`, { decision: 'reject', note: 'החלון עדיין מלוכלך' });
  assert.equal(decided.body.task.status, 'rejected');
  assert.equal(decided.body.task.arbiter_note, 'החלון עדיין מלוכלך');
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben') })).status, 409);
  assert.equal(await balanceOf('ben'), before);
  assert.equal((await call('ben', 'POST', `/api/tasks/${id}/release`)).status, 200);
  const reopened = (await call('ben', 'GET', `/api/tasks/${id}`)).body.task;
  assert.equal(reopened.arbiter_id, null);
});

test('with no third member there is no arbiter, and the other member decides', async () => {
  assert.equal((await call('pat', 'POST', '/api/households', { name: 'זוג', memberName: 'פט' })).status, 201);
  const pair = (await call('pat', 'GET', '/api/household')).body.household.invite_code;
  assert.equal((await call('quin', 'POST', '/api/households/join', { code: pair, member: 'new', name: 'קווין' })).status, 200);
  const id = await newTask('pat');
  await call('quin', 'POST', `/api/tasks/${id}/claim`);
  const beforeId = (await call('quin', 'GET', `/api/tasks/${id}`)).body.task.before_photo_id;
  const identical = Buffer.from((await call('quin', 'GET', `/api/photos/${beforeId}`)).body);
  await call('quin', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('quin', identical) });
  const appealed = await call('quin', 'POST', `/api/tasks/${id}/appeal`);
  assert.equal(appealed.status, 200);
  assert.equal(appealed.body.task.arbiter_id, null);
  assert.equal((await call('quin', 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })).status, 409);
  assert.equal((await call('pat', 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })).status, 200);
});

test('if the AI is down the task goes back to the claimer, with no points', async () => {
  const broken = createApp({ sql, verify, ai: { demo: false, analyze: async () => { throw new Error('down'); }, verify: async () => { throw new Error('down'); } } });
  const id = await newTask('ann');
  await call('ben', 'POST', `/api/tasks/${id}/claim`);
  const r = await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben') }, broken);
  assert.equal(r.status, 502);
  assert.equal((await call('ben', 'GET', `/api/tasks/${id}`)).body.task.status, 'claimed');
  assert.equal((await call('ann', 'POST', '/api/ai/analyze', { photoId: await photoFor('ann') }, broken)).status, 502);
});

test('a real AI verdict of "uncertain" goes to human review', async () => {
  const unsure = createApp({ sql, verify, ai: { demo: false, analyze: async () => ({}), verify: async () => ({ verdict: 'uncertain', reason: 'לא בטוח' }) } });
  const id = await newTask('ann');
  await call('ben', 'POST', `/api/tasks/${id}/claim`);
  const r = await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben') }, unsure);
  assert.equal(r.body.task.status, 'needs_review');
  const decisions = await Promise.all(['ann', 'cal'].map(who =>
    call(who, 'POST', `/api/tasks/${id}/review`, { decision: 'approve' })));
  assert.deepEqual(decisions.map(r => r.status).sort(), [200, 409]);
  const ledger = (await call('ben', 'GET', '/api/ledger')).body;
  assert.equal(ledger.entries.filter(entry => entry.task_id === id).length, 1);
});

test('dashboard, ledger, and activity reflect what happened', async () => {
  const d = (await call('ann', 'GET', '/api/dashboard')).body;
  assert.equal(d.members.length, 3);
  assert.ok(d.events.length > 0);
  const act = (await call('ann', 'GET', '/api/activity')).body;
  assert.ok(act.members.find((m) => m.completed >= 1));
  const ledger = (await call('ben', 'GET', '/api/ledger')).body;
  assert.ok(ledger.entries.length >= 2);
  assert.equal(ledger.balance, ledger.opening + ledger.carry + ledger.entries.reduce((s, e) => s + e.points, 0));
  const ach = (await call('ben', 'GET', '/api/achievements')).body;
  assert.ok(Number.isInteger(ach.count) && ach.count >= 0);
  assert.ok(Array.isArray(ach.earned));
  assert.equal('balance' in ach, false);
});

test('a full balance survives the history cap and dashboard only shows five open tasks', async () => {
  const { members, me } = (await call('ann', 'GET', '/api/dashboard')).body;
  const { household_id } = me;
  const prior = (await call('ann', 'GET', '/api/ledger')).body;
  const publisher = members.find(m => m.id !== me.id);
  await sql`WITH done AS (
    INSERT INTO tasks (title, category, complexity, points, status, published_by, claimed_by, household_id)
    SELECT 'test', 'cleaning', 'low', 10, 'completed', ${publisher.id}, ${me.id}, ${household_id} FROM generate_series(1,101)
    RETURNING id, claimed_by, points)
    INSERT INTO points_ledger (task_id, member_id, points) SELECT id, claimed_by, points FROM done`;
  const ledger = (await call('ann', 'GET', '/api/ledger')).body;
  assert.equal(ledger.entries.length, 100);
  assert.equal(ledger.count, prior.count + 101);
  assert.equal(ledger.balance, prior.balance + 1010);
  await sql`INSERT INTO tasks (title, category, complexity, points, published_by, household_id)
    SELECT 'open', 'cleaning', 'low', 10, ${publisher.id}, ${household_id} FROM generate_series(1,7)`;
  const dashboard = (await call('ann', 'GET', '/api/dashboard')).body;
  assert.equal(dashboard.open.length, 5);
  assert.equal(dashboard.members.find(m => m.id === me.id).balance, ledger.balance);
  assert.equal(dashboard.completed, ledger.count);
  assert.ok(dashboard.members.every(m => m.level.title));
  assert.ok(dashboard.members.find(m => m.id === me.id).level.total >= 1010);
});

test('concurrent publish creates just one chore per photo', async () => {
  const photoId = await photoFor('ann');
  const { body: { category, complexity } } = await call('ann', 'POST', '/api/ai/analyze', { photoId });
  const publish = () => call('ann', 'POST', '/api/tasks', { title: 'test', category, complexity, photoId });
  const results = await Promise.all([publish(), publish()]);
  assert.equal(results.filter(r => r.status === 201).length, 1);
  assert.equal(results.find(r => r.status !== 201).body.error, 'photo_used');
});

test('a failed retry and a retake both preserve the rejected evidence and right to appeal', async () => {
  const id = await newTask('ann');
  const post = (action, body, instance) => call('ben', 'POST', `/api/tasks/${id}/${action}`, body, instance);
  const submit = async (verifyPhoto) => post('submit', { photoId: await photoFor('ben') },
    createApp({ sql, verify, ai: { verify: verifyPhoto } }));
  await post('claim');
  const first = await submit(async () => ({ verdict: 'rejected', reason: 'original' }));
  assert.equal(first.body.task.status, 'rejected');
  for (const [check, status] of [
    [async () => { throw new Error('outage'); }, 502],
    [async () => ({ verdict: 'retake', reason: 'blurry' }), 200],
  ]) {
    assert.equal((await submit(check)).status, status);
    const { body: { task } } = await call('ben', 'GET', `/api/tasks/${id}`);
    assert.equal(task.status, 'rejected');
    assert.equal(task.after_photo_id, first.body.task.after_photo_id);
    assert.equal(task.verdict_note, 'original');
  }
  assert.equal((await post('appeal', { note: 'check again' })).status, 200);
});

test('age and votes change only open offers, release resets and cap holds', async () => {
  const id = await newTask('ann');
  const path = `/api/tasks/${id}`;
  const offer = async () => (await call('ben','GET',path)).body.task.points;
  await sql`UPDATE tasks SET points=20 WHERE id=${id}`;
  for (const [hours,price] of [[0,20],[48,20],[71,20],[72,21],[144,22],[216,23],[288,24],[2400,24]]) {
    await sql`UPDATE tasks SET available_at=now()-${hours}::int*interval '1 hour' WHERE id=${id}`;
    assert.equal(await offer(),price);
  }
  for (const who of ['zed','ann']) assert.equal((await call(who,'POST',path+'/vote',{vote:-1})).status,409);
  for (const who of ['ben','cal']) assert.equal((await call(who,'POST',path+'/vote',{vote:-1})).status,200);
  assert.equal(await offer(),22);
  await call('ben','POST',path+'/claim');
  await sql`UPDATE tasks SET available_at=now() WHERE id=${id}`;
  assert.equal(await offer(),22);
  assert.equal((await call('cal','POST',path+'/vote',{vote:1})).status,409);
  await call('ben','POST',path+'/release');
  assert.equal(await offer(),20);
});

test('shared review excludes helpers, conserves odd totals and schedules one successor', async () => {
  const id = await newTask('ann',{repeatDays:7,dueOn:'2099-01-01'});
  const path = `/api/tasks/${id}`;
  await sql`UPDATE tasks SET points=21 WHERE id=${id}`;
  const act = (who,action,body,app) => call(who,'POST',path+'/'+action,body,app);
  await act('ben','claim');
  assert.equal((await act('cal','join')).status,409);
  await act('ben','share');
  assert.equal((await act('zed','join')).status,409);
  assert.equal((await act('cal','join')).status,200);
  assert.equal((await act('cal','join')).status,409);
  const unsure = createApp({sql,verify,ai:{verify:async()=>({verdict:'uncertain',reason:'test'})}});
  await act('ben','submit',{photoId:await photoFor('ben')},unsure);
  assert.equal((await call('cal','GET','/api/review')).body.tasks.some(t=>t.id===id),false);
  assert.equal((await act('cal','review',{decision:'approve'})).status,409);
  const activity = async () => (await call('ann','GET','/api/activity')).body;
  const prior = await activity();
  const ben = await balanceOf('ben'), cal = await balanceOf('cal');
  assert.equal((await act('ann','review',{decision:'approve'})).status,200);
  assert.equal((await act('ann','review',{decision:'approve'})).status,409);
  assert.equal(await balanceOf('ben'),ben+11);
  assert.equal(await balanceOf('cal'),cal+10);
  const after = await activity();
  assert.equal(after.total, prior.total+1);
  assert.equal(after.members.filter(m=>m.completed>prior.members.find(p=>p.id===m.id).completed).length,2);
  const detail = (await call('ann','GET',path)).body;
  assert.equal(detail.submissions.length,1);
  assert.equal((await call('zed','GET',path)).status,404);
  const next = (await call('ann','GET','/api/dashboard')).body.scheduled.filter(t=>t.title===detail.task.title);
  assert.equal(next.length,1);
  const url = '/api/tasks/'+next[0].id;
  assert.equal((await call('ben','POST',url+'/claim')).status,409);
  await sql`UPDATE tasks SET available_at=now() WHERE id=${next[0].id}`;
  assert.equal((await call('ben','POST',url+'/claim')).status,200);
  assert.equal((await call('ben','POST',url+'/submit',{photoId:await photoFor('ben')})).body.verdict,'uncertain');
});

test('alerts advance only for their reader and admin requires explicit account', async () => {
  const dashboard = async who => (await call(who,'GET','/api/dashboard')).body;
  const alerts = (await dashboard('ben')).alerts;
  assert.ok(alerts.length);
  const through = alerts.at(-1).id;
  await call('ben','POST','/api/alerts/read',{through});
  assert.ok((await dashboard('ben')).alerts.every(e=>e.id>through));
  assert.ok((await dashboard('ann')).alerts.length);
  const admin = createApp({sql,verify,platformAdmins:new Set([`u:ben-${run}`])});
  assert.equal((await call('ann','GET','/api/admin',undefined,admin)).status,403);
  assert.ok((await call('ben','GET','/api/admin',undefined,admin)).body.homes>=2);
  const setting = (who, enabled) => call(who,'POST','/api/admin/demand',{enabled},admin);
  assert.equal((await setting('ann',false)).status,403);
  assert.equal((await setting('ben',false)).status,200);
  try {
    const id = await newTask('ann');
    await sql`UPDATE tasks SET available_at=now()-interval '60 days', points=20 WHERE id=${id}`;
    assert.equal((await call('ben','GET',`/api/tasks/${id}`)).body.task.points,20);
  } finally { await setting('ben',true); }
});

test('duplicate content warning, schedule validation and reused evidence', async () => {
  const bytes=jpeg();
  const publish = async (title,extra={}) => {
    const photoId=await photoFor('ann',bytes);
    const {category,complexity}=(await call('ann','POST','/api/ai/analyze',{photoId})).body;
    return call('ann','POST','/api/tasks',{photoId,title,category,complexity,...extra});
  };
  assert.equal((await publish('schedule',{dueOn:'2099-02-30'})).status,400);
  const first=(await publish('first')).body.id;
  assert.equal((await publish('second')).body.duplicate,first);
  const second=(await publish('second',{confirmDuplicate:first})).body.id;
  const evidence=jpeg();
  for (const id of [first,second]) {
    await call('ben','POST',`/api/tasks/${id}/claim`);
    const res=await call('ben','POST',`/api/tasks/${id}/submit`,{photoId:await photoFor('ben',evidence)});
    assert.equal(res.body.verdict,id===first?'approved':'uncertain');
  }
});

test('repeat carries at most seven idle days, ignores execution time and decays on fast pickup', async () => {
  let id = await newTask('ann',{repeatDays:1});
  for (const [wait,prior,expected] of [[30,0,24],[7,7,24],[0,14,24],[0,7,22]]) {
    await sql`UPDATE tasks SET points=20,available_at=now()-${wait}::int*interval '24 hours' WHERE id=${id}`;
    const path = `/api/tasks/${id}`;
    const task = (await call('ben','POST',path+'/claim')).body.task;
    assert.equal(task.prior_wait_days,prior);
    assert.equal(task.points,expected);
    await sql`UPDATE tasks SET claimed_at=claimed_at-interval '60 days',available_at=available_at-interval '60 days' WHERE id=${id}`;
    const res=await call('ben','POST',path+'/submit',{photoId:await photoFor('ben')});
    if (res.body.verdict==='uncertain') await call('ann','POST',path+'/review',{decision:'approve'});
    const next=(await call('ann','GET','/api/dashboard')).body.scheduled.find(t=>t.title===task.title);
    id=next.id;
  }
});

test('operations: protected dashboard, reversible suspension, audit and incident lifecycle', async () => {
  const platformAdmins = new Set([`u:ann-${run}`]);
  const api = createApp({sql,verify,platformAdmins,ai:{model:'test',analyze:async()=>{throw Error('private');}}});
  const request = (who,path='',body) => call(who,body?'POST':'GET','/api/admin'+path,body,api);
  assert.equal((await request('ben')).status,403);
  assert.equal((await request('ann','?days=0')).status,400);
  const admin = (await request('ann')).body;
  assert.ok(admin.people.every(p=>!('user_id' in p)));
  const id = (await call('ben','GET','/api/dashboard')).body.me.id;
  assert.equal((await request('cal','/suspend',{id})).status,403);
  assert.equal((await request('ann','/suspend',{id:admin.people.find(p=>p.developer).id})).status,403);
  assert.equal((await request('ann','/suspend',{id})).status,200);
  assert.equal((await call('ben','GET','/api/dashboard',undefined,api)).body.error,'suspended');
  assert.equal((await call('ben','POST','/api/photos',jpeg(),api)).status,403);
  assert.equal((await request('ann','/restore',{id})).status,200);
  const photoId=await photoFor('ben');
  for(let i=0;i<2;i++) assert.equal((await call('ben','POST','/api/ai/analyze',{photoId},api)).status,502);
  const data=(await request('ann')).body;
  assert.equal(data.calls.find(row=>row.model==='test').errors,2);
  assert.ok(!JSON.stringify(data).includes('private'));
  const issue=data.issues.find(i=>i.area==='analyze'&&!i.resolved_at);
  assert.ok(issue.occurrences>=2);
  assert.equal((await request('cal','/resolve',{id:issue.id})).status,403);
  assert.equal((await request('ann','/resolve',{id:issue.id})).status,200);
  assert.equal((await request('ann','/resolve',{id:issue.id})).status,409);
  assert.deepEqual((await request('ann')).body.audit.slice(0,3).map(x=>x.action),['resolve','restore','suspend']);
});

test('usage costs require matching rates and token counts, never exposed in photo results', async () => {
  const ai=createAi({GEMINI_API_KEY:'fixture',AI_MODEL:'fixture-model'},async()=>Response.json({
    choices:[{message:{content:'{"retake":true}'}}],usage:{prompt_tokens:1000,completion_tokens:50}
  }));
  const env={DOMUS_PRICE_MODEL:'fixture-model',DOMUS_INPUT_USD_PER_MILLION:'2',DOMUS_OUTPUT_USD_PER_MILLION:'4'};
  for(const price of [true,false]){
    const ops=operations({ai,sql,env:price?env:{...env,DOMUS_PRICE_MODEL:'other'}});
    const result=await ops.track('analyze',{data:jpeg(),mime:'image/jpeg'});
    assert.ok(result.retake && !result.usage);
    const [row]=await sql`SELECT * FROM ai_calls WHERE model='fixture-model' ORDER BY id DESC LIMIT 1`;
    assert.equal(row.input_tokens,1000);
    assert.equal(row.output_tokens,50);
    assert.equal(row.usd===null?null:Number(row.usd),price?0.0022:null);
  }
});

test('pilot: preferences, vacation, feedback, feature guards and controlled template pricing',async()=>{
  const admin=createApp({sql,verify,ai:createAi({}),platformAdmins:new Set([`u:ann-${run}`])});
  const change=(key,body)=>call('ann','POST','/api/admin/'+key,body,admin);
  const pilot=(key,body)=>call('ben','POST','/api/pilot/'+key,body);
  assert.equal((await pilot('preferences',{cleaning:1,other:999})).status,200);
  assert.equal((await call('ben','GET','/api/dashboard')).body.preferences.other,0);
  assert.equal((await pilot('vacation',{until:'2099-12-31'})).status,200);
  await newTask('ann');
  assert.equal((await call('ben','GET','/api/dashboard')).body.alerts.length,0);
  await pilot('vacation',{until:null});
  assert.equal((await pilot('feedback',{kind:'bug',message:'fixture'})).status,200);
  const report=(await call('ann','GET','/api/admin',undefined,admin)).body.reports[0];
  assert.equal((await change('close',{id:report.id})).status,200);
  assert.equal((await change('switch',{id:'templates',enabled:false})).status,200);
  assert.equal((await pilot('templates',{index:0})).status,403);
  await change('switch',{id:'templates',enabled:true});
  const {id}=(await pilot('templates',{index:0,points:999})).body;
  assert.equal((await call('ann','GET','/api/tasks/'+id)).body.task.points,10);
  assert.equal((await pilot('templates',{index:0})).status,409);
  assert.equal((await pilot('push',{endpoint:'invalid'})).status,403);
  await change('switch',{id:'push',enabled:true});
  assert.equal((await pilot('push',{endpoint:'invalid'})).status,400);
  await change('switch',{id:'push',enabled:false});
  const guarded=await call('ben','POST','/api/admin/switch',{id:'google',enabled:false},admin);
  assert.equal(guarded.status,403);
  assert.equal((await call(null,'GET','/features')).body.google,true);
  await change('switch',{id:'google',enabled:false});
  assert.equal((await call(null,'GET','/features')).body.google,false);
  await change('switch',{id:'google',enabled:true});
  assert.equal((await call(null,'GET','/features')).body.google,true);
  await change('switch',{id:'google',enabled:false});
  assert.equal((await change('budget',{amount:0})).status,200);
  try {
    const ops=operations({sql,ai:{model:'fixture',analyze:()=>assert.fail('budget bypass')}});
    await assert.rejects(ops.track('analyze'),/budget/);
  } finally {await change('budget',{amount:null});}
});

test('swaps require recipient consent, stay in household and expire on release',async()=>{
  const one=await newTask('ann'), two=await newTask('ann');
  const swap=(who,body)=>call(who,'POST','/api/pilot/swaps',body);
  const offer={action:'offer',offered:one,wanted:two};
  await call('ben','POST','/api/tasks/'+one+'/claim');
  await call('cal','POST','/api/tasks/'+two+'/claim');
  assert.equal((await swap('zed',offer)).status,400);
  const {id}=(await swap('ben',offer)).body;
  assert.ok(id);
  assert.equal((await swap('ben',{action:'accept',id})).status,400);
  assert.equal((await swap('zed',{action:'accept',id})).status,400);
  assert.equal((await swap('cal',{action:'accept',id})).status,200);
  assert.equal((await swap('cal',{action:'accept',id})).status,400);
  const expired=(await swap('cal',offer)).body.id;
  assert.ok(expired);
  await call('cal','POST','/api/tasks/'+one+'/release');
  assert.equal((await swap('ben',{action:'accept',id:expired})).status,400);
});

test('photos: only the uploader can delete one, and not while a chore still uses it', async () => {
  const unused = await photoFor('ann');
  assert.equal((await call('ben', 'DELETE', `/api/photos/${unused}`)).status, 404);
  assert.equal((await call('ann', 'DELETE', `/api/photos/${unused}`)).status, 200);
  assert.equal((await call('ann', 'GET', `/api/photos/${unused}`)).status, 404);
  assert.equal((await call('ann', 'DELETE', '/api/photos/not-a-uuid')).status, 404);

  const id = await newTask('ann');
  const { before_photo_id: beforePhoto } = (await call('ann', 'GET', `/api/tasks/${id}`)).body.task;
  assert.equal((await call('ann', 'DELETE', `/api/photos/${beforePhoto}`)).status, 409);
  assert.equal((await call('ann', 'GET', `/api/photos/${beforePhoto}`)).status, 200);
  const owned = (await call('ann', 'GET', `/api/tasks/${id}`)).body.ownPhotoIds;
  assert.ok(owned.includes(beforePhoto));
});

test('an expired verification restores rejection and ignores the old result', async () => {
  const id = await newTask('ann');
  const path = `/api/tasks/${id}`;
  const post = (action, body, instance) => call('ben', 'POST', path + action, body, instance);
  assert.equal((await post('/claim')).status, 200);
  const originalPhoto = await photoFor('ben');
  const rejecting = createApp({ sql, verify, ai: { verify: async () => ({ verdict: 'rejected', reason: 'original' }) } });
  assert.equal((await post('/submit', { photoId: originalPhoto }, rejecting)).status, 200);

  let started;
  let finishOld;
  const entered = new Promise((resolve) => { started = resolve; });
  const delayed = new Promise((resolve) => { finishOld = resolve; });
  const oldApp = createApp({ sql, verify, ai: { verify: () => { started(); return delayed; } } });
  const retryPhoto = await photoFor('ben');
  const oldRequest = post('/submit', { photoId: retryPhoto }, oldApp);
  try {
    await Promise.race([entered, oldRequest.then(() => { throw new Error('Verification did not start'); })]);
    await sql`UPDATE tasks SET verification_deadline = now() - interval '1 second' WHERE id = ${id}`;
    const restored = (await call('ben', 'GET', path)).body.task;
    assert.equal(restored.status, 'rejected');
    assert.equal(restored.after_photo_id, originalPhoto);
    assert.equal(restored.verdict_note, 'original');

    const next = await post('/submit', { photoId: retryPhoto }, rejecting);
    assert.equal(next.status, 200);
    finishOld({ verdict: 'approved', reason: 'late result' });
    assert.equal((await oldRequest).status, 409);
    const current = (await call('ben', 'GET', path)).body.task;
    assert.equal(current.status, 'rejected');
    assert.equal(current.after_photo_id, retryPhoto);
    assert.equal(current.verdict_note, 'original');
  } finally {
    finishOld({ verdict: 'rejected', reason: 'cleanup' });
    await oldRequest;
  }
});

test('concurrent submissions cannot assign the same after photo to two tasks', async () => {
  const ids = [await newTask('ann'), await newTask('ann')];
  for (const id of ids) assert.equal((await call('ben', 'POST', `/api/tasks/${id}/claim`)).status, 200);
  const photoId = await photoFor('ben');
  const results = await Promise.all(ids.map((id) => call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId })));
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 400]);
  assert.equal(results.find(({ status }) => status === 400).body.error, 'photo_used');
});

test('a chore can be published without a photo and is checked by a person', async () => {
  const publish = (who, body) => call(who, 'POST', '/api/tasks', body);
  assert.equal((await publish('ann', { title: '', category: 'shopping', complexity: 'medium', noPhoto: true })).status, 400);
  assert.equal((await publish('ann', { title: 'קניות', category: 'nope', complexity: 'medium', noPhoto: true })).status, 400);
  assert.equal((await publish('lonely', { title: 'קניות', category: 'shopping', complexity: 'medium', noPhoto: true })).status, 403);

  const title = `קניות ללא תמונה ${run}`;
  const made = await publish('ann', { title, category: 'shopping', complexity: 'high', noPhoto: true });
  assert.equal(made.status, 201);
  const path = `/api/tasks/${made.body.id}`;
  const task = (await call('ben', 'GET', path)).body.task;
  assert.equal(task.before_photo_id, null);
  assert.equal(task.points, 25);
  // The same title is flagged unless the member confirms it, and a second no-photo chore does not collide on photos.
  assert.equal((await publish('ann', { title, category: 'shopping', complexity: 'high', noPhoto: true })).status, 409);
  assert.equal((await publish('ann', { title, category: 'shopping', complexity: 'high', noPhoto: true, confirmDuplicate: made.body.id })).status, 201);

  assert.equal((await call('ben', 'POST', path + '/claim')).status, 200);
  const submitted = await call('ben', 'POST', path + '/submit', { photoId: await photoFor('ben') });
  assert.equal(submitted.status, 200);
  assert.equal(submitted.body.verdict, 'uncertain');
  assert.equal(submitted.body.task.status, 'needs_review');
  const before = await balanceOf('ben');
  assert.equal((await call('ben', 'POST', path + '/review', { decision: 'approve' })).status, 409);
  assert.equal((await call('ann', 'POST', path + '/review', { decision: 'approve' })).status, 200);
  assert.equal(await balanceOf('ben'), before + 25);
});

test('last month decides who starts this month ahead and who starts in deficit', async () => {
  assert.equal((await call('mo', 'POST', '/api/households', { name: 'חודשי', memberName: 'מו' })).status, 201);
  const invite = (await call('mo', 'GET', '/api/household')).body.household.invite_code;
  assert.equal((await call('li', 'POST', '/api/households/join', { code: invite, member: 'new', name: 'לי' })).status, 200);
  const id = await newTask('mo');
  assert.equal((await call('li', 'POST', `/api/tasks/${id}/claim`)).status, 200);
  const [{ household_id: home, claimed_by: li, points }] = await sql`SELECT household_id, claimed_by, points FROM tasks WHERE id = ${id}`;
  // The chore was credited last month, and both members were already there.
  await sql`UPDATE members SET created_at = now() - interval '70 days' WHERE household_id = ${home}`;
  await sql`UPDATE tasks SET status = 'completed' WHERE id = ${id}`;
  await sql`INSERT INTO points_ledger (task_id, member_id, points, created_at)
    VALUES (${id}, ${li}, ${points}, date_trunc('month', now() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem' - interval '1 day')`;
  const home_ = (await call('li', 'GET', '/api/dashboard')).body;
  assert.deepEqual(home_.members.map(m => [m.name, m.balance, m.rank]), [['לי', 10, 1], ['מו', -10, 2]]);
  assert.equal(home_.lastMonth.winners[0].name, 'לי');
  assert.equal(home_.lastMonth.losers[0].name, 'מו');
  const ledger = (await call('mo', 'GET', '/api/ledger')).body;
  const past = ledger.history[0];
  assert.deepEqual(past.members.map(m => [m.name, m.balance, m.rank]), [['לי', points, 1], ['מו', 0, 2]]);
  assert.deepEqual(past.winners, [li]);
  assert.deepEqual([ledger.balance, ledger.carry, ledger.entries.length, ledger.count], [-10, -10, 0, 0]);
});

test('profile pictures: own picture per member, one for the home, private and replaced cleanly', async () => {
  const mine = await photoFor('ann');
  assert.equal((await call('ben', 'PUT', '/api/me/picture', { photoId: mine })).status, 404);
  assert.equal((await call('zed', 'PUT', '/api/household/picture', { photoId: mine })).status, 404);
  assert.equal((await call('ann', 'PUT', '/api/me/picture', {})).status, 400);
  assert.equal((await call('ann', 'PUT', '/api/me/picture', { photoId: mine })).status, 200);
  const rows = (await call('ben', 'GET', '/api/dashboard')).body.members;
  assert.equal(rows.filter((m) => m.avatar === mine).length, 1);
  assert.equal((await call('ben', 'GET', `/api/photos/${mine}`)).status, 200);
  assert.equal((await call('zed', 'GET', `/api/photos/${mine}`)).status, 404);

  const next = await photoFor('ann');
  assert.equal((await call('ann', 'PUT', '/api/me/picture', { photoId: next })).status, 200);
  assert.equal((await call('ann', 'GET', `/api/photos/${mine}`)).status, 404);
  assert.equal((await call('ann', 'GET', '/api/me')).body.me.avatar, next);

  const home = await photoFor('ben');
  assert.equal((await call('ben', 'PUT', '/api/household/picture', { photoId: home })).status, 200);
  assert.equal((await call('ann', 'GET', '/api/household')).body.household.photo, home);
  assert.equal((await call('ann', 'PUT', '/api/household/picture', { photoId: null })).status, 200);
  assert.equal((await call('ann', 'GET', '/api/me')).body.me.household_photo, null);
  assert.equal((await call('ann', 'GET', `/api/photos/${home}`)).status, 404);

  assert.equal((await call('ann', 'DELETE', `/api/photos/${next}`)).status, 200);
  assert.equal((await call('ann', 'GET', '/api/me')).body.me.avatar, null);
});

test('a completed chore can be disputed once, and the points follow the decision', async () => {
  const sure = createApp({ sql, verify, ai: { demo: false, verify: async () => ({ verdict: 'approved', reason: 'נקי' }) } });
  const done = async () => {
    const id = await newTask('ann', { repeatDays: 7 });
    await call('ben', 'POST', `/api/tasks/${id}/claim`);
    await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben') }, sure);
    return id;
  };
  const dispute = (who, id, note = 'נשאר אבק') => call(who, 'POST', `/api/tasks/${id}/dispute`, { note });
  const start = await balanceOf('ben');
  const id = await done();
  const points = (await balanceOf('ben')) - start;
  assert.ok(points > 0);

  const listed = (await call('ann', 'GET', '/api/tasks/recent')).body.tasks.find((t) => t.id === id);
  assert.equal(listed.can_dispute, true);
  assert.equal((await call('ben', 'GET', `/api/tasks/${id}`)).body.canDispute, false);
  assert.equal((await dispute('ben', id)).status, 409);
  assert.equal((await dispute('zed', id)).status, 409);
  assert.equal((await dispute('ann', id, '  ')).status, 400);
  const asked = await dispute('ann', id);
  assert.equal(asked.status, 200);
  assert.equal(asked.body.task.status, 'needs_review');
  assert.equal(asked.body.task.arbiter_name, 'קל');
  assert.equal(await balanceOf('ben'), start + points);
  assert.equal((await call('ann', 'POST', `/api/tasks/${id}/review`, { decision: 'reject' })).status, 403);
  assert.equal((await call('cal', 'POST', `/api/tasks/${id}/review`, { decision: 'reject' })).status, 200);
  assert.equal(await balanceOf('ben'), start);
  assert.equal((await call('ben', 'GET', `/api/tasks/${id}`)).body.task.status, 'rejected');
  assert.equal((await dispute('ann', id)).status, 409);

  const kept = await done();
  const after = await balanceOf('ben');
  await dispute('cal', kept);
  assert.equal((await call('cal', 'GET', '/api/review')).body.tasks.some((t) => t.id === kept), false);
  assert.equal((await call('cal', 'POST', `/api/tasks/${kept}/review`, { decision: 'approve' })).status, 409);
  assert.equal((await call('ann', 'POST', `/api/tasks/${kept}/review`, { decision: 'approve' })).status, 200);
  assert.equal(await balanceOf('ben'), after);
  assert.equal((await dispute('ann', kept)).status, 409);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM tasks WHERE title = (SELECT title FROM tasks WHERE id = ${kept})`;
  assert.equal(n, 2);
});

test('claim, completion and dispute each notify only the member they concern', async () => {
  // A throwaway VAPID setup: the sender is replaced, so nothing leaves the test.
  Object.assign(process.env, { VAPID_PUBLIC_KEY: 'test', VAPID_PRIVATE_KEY: 'test', VAPID_SUBJECT: 'mailto:test@example.com' });
  const sent = [];
  const pushing = createApp({ sql, verify, ai: { demo: false, analyze: createAi({}).analyze, verify: async () => ({ verdict: 'approved', reason: 'נקי' }) },
    sendPush: async (sub, payload) => { sent.push([sub.endpoint.split('/').at(-1), JSON.parse(payload).type]); } });
  const [offer] = await sql`SELECT switches FROM offer_settings`;
  await sql`UPDATE offer_settings SET switches = switches || '{"push":true,"alerts":true,"vacation":false}'::jsonb`;
  try {
    for (const who of ['ann', 'ben', 'cal']) {
      await sql`INSERT INTO subscriptions(endpoint,member_id,keys)
        SELECT ${`https://fcm.googleapis.com/${run}/${who}`}, id, '{}'::jsonb FROM members WHERE user_id = ${`u:${who}-${run}`}`;
    }
    const heard = (type) => sent.filter(([, t]) => t === type).map(([who]) => who).sort();
    const personal = async (who, id) => (await call(who, 'GET', '/api/dashboard')).body.alerts
      .filter((a) => a.task_id === id && a.personal).map((a) => a.personal);
    for (const who of ['ann', 'ben', 'cal']) {
      const { alerts } = (await call(who, 'GET', '/api/dashboard')).body;
      if (alerts.length) await sql`UPDATE members SET seen_event = (SELECT max(id) FROM events) WHERE user_id = ${`u:${who}-${run}`}`;
    }

    const id = await newTask('ann');
    await call('ben', 'POST', `/api/tasks/${id}/claim`, undefined, pushing);
    assert.deepEqual(heard('claimed'), ['ann']);
    await call('ben', 'POST', `/api/tasks/${id}/submit`, { photoId: await photoFor('ben') }, pushing);
    assert.deepEqual(heard('performed'), ['ann']);
    assert.deepEqual(await personal('ann', id), ['claimed', 'performed']);
    assert.deepEqual(await personal('cal', id), []);

    sent.length = 0;
    assert.equal((await call('cal', 'POST', `/api/tasks/${id}/dispute`, { note: 'נשאר אבק' }, pushing)).status, 200);
    assert.deepEqual(heard('disputed'), ['ben']);
    assert.deepEqual(heard('update'), ['ann']);
    assert.deepEqual(await personal('ben', id), ['disputed']);
  } finally {
    await sql`DELETE FROM subscriptions WHERE endpoint LIKE ${`https://fcm.googleapis.com/${run}/%`}`;
    await sql`UPDATE offer_settings SET switches = ${JSON.stringify(offer.switches)}::jsonb`;
  }
});

test('a roommate profile dates each action, newest first, and leaves check verdicts out', async () => {
  const { members } = (await call('ann', 'GET', '/api/household')).body;
  let seen = 0;
  for (const m of members) {
    const { events } = (await call('ann', 'GET', `/api/members/${m.id}`)).body;
    assert.ok(events.length <= 5);
    for (const [i, e] of events.entries()) {
      assert.ok(Date.parse(e.created_at));
      assert.ok(!['rejected', 'retake', 'needs_review', 'review_rejected'].includes(e.type));
      if (i) assert.ok(events[i - 1].id > e.id);
    }
    seen += events.length;
  }
  assert.ok(seen > 0);
});

test('only the admin can delete a home, and it is gone for everyone in it', async () => {
  const made = await call('owner', 'POST', '/api/households', { name: 'למחיקה', memberName: 'דנה' });
  assert.equal(made.status, 201);
  const { household } = (await call('owner', 'GET', '/api/household')).body;
  assert.equal((await call('mate', 'POST', '/api/households/join', { code: household.invite_code, member: 'new', name: 'גל' })).status, 200);
  await newTask('owner');
  assert.equal((await call('mate', 'DELETE', '/api/household')).status, 403);
  assert.deepEqual((await call('owner', 'DELETE', '/api/household')).body, { outcome: 'closed' });
  for (const who of ['owner', 'mate']) assert.deepEqual((await call(who, 'GET', '/api/me')).body, { me: null });
  assert.equal((await sql`SELECT 1 FROM households WHERE id = ${household.id}`).length, 0);
});
