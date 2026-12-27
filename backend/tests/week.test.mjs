// The weekly graph: seven Israel-time days, one home only, and no member details.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { neon } from '@neondatabase/serverless';
import { createApp } from '../src/app.js';
import { createAi } from '../src/ai.js';

const sql = neon(process.env.DATABASE_URL);
const app = createApp({ sql, verify: async (token) => ({ id: token }), ai: createAi({}) });
const run = Date.now();

async function call(who, method, path, body) {
  const res = await app.request(path, {
    method, headers: { authorization: `Bearer week-${who}-${run}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function home(admin, other) {
  assert.equal((await call(admin, 'POST', '/api/households', { name: 'בית', memberName: 'אן' })).status, 201);
  const [me] = await sql`SELECT id, household_id FROM members WHERE user_id = ${`week-${admin}-${run}`}`;
  const [mate] = await sql`INSERT INTO members (id, name, household_id) VALUES (${`week-${other}-${run}`}, 'בן', ${me.household_id}) RETURNING id`;
  // Completes a chore `ago` days back, at an Israel clock time.
  const complete = (ago, time) => sql`WITH done AS (
      INSERT INTO tasks (title, category, complexity, points, status, published_by, claimed_by, household_id)
      VALUES ('שבוע', 'cleaning', 'low', 10, 'completed', ${mate.id}, ${me.id}, ${me.household_id}) RETURNING id, claimed_by, points)
    INSERT INTO points_ledger (task_id, member_id, points, created_at)
    SELECT id, claimed_by, points, ((now() AT TIME ZONE 'Asia/Jerusalem')::date - ${ago}::int + ${time}::time) AT TIME ZONE 'Asia/Jerusalem' FROM done`;
  const open = () => sql`INSERT INTO tasks (title, category, complexity, points, published_by, household_id)
    VALUES ('פתוחה', 'cleaning', 'low', 10, ${mate.id}, ${me.household_id})`;
  return { complete, open };
}

const israelDay = (ago) => {
  const [y, m, d] = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - ago)).toISOString().slice(0, 10);
};

test('a quiet home gets seven zero days, oldest first, ending today', async () => {
  await home('quiet', 'quiet2');
  const { status, body } = await call('quiet', 'GET', '/api/activity/week');
  assert.equal(status, 200);
  assert.deepEqual(body, { days: [6, 5, 4, 3, 2, 1, 0].map((ago) => ({ day: israelDay(ago), completed: 0 })) });
});

test('days are cut at midnight in Israel, and older or open chores are left out', async () => {
  const ours = await home('ann', 'ben');
  const theirs = await home('zed', 'zoe');
  await ours.complete(7, '23:59');
  await ours.complete(6, '00:00');
  await ours.complete(2, '00:30');
  await ours.complete(2, '23:59');
  await ours.complete(1, '00:00');
  await ours.complete(0, '00:00');
  await ours.open();
  await theirs.complete(2, '12:00');
  const counts = async (who) => (await call(who, 'GET', '/api/activity/week')).body.days.map((d) => d.completed);
  assert.deepEqual(await counts('ann'), [1, 0, 0, 0, 2, 1, 1]);
  assert.deepEqual(await counts('zed'), [0, 0, 0, 0, 1, 0, 0]);
});

test('someone with no home gets no graph', async () => {
  assert.equal((await call('nobody', 'GET', '/api/activity/week')).status, 403);
});
