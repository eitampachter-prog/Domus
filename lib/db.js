import { neon } from '@neondatabase/serverless';
import { POINTS } from './points.js';

// Created on first use so that `next build` does not need a database.
let client;
const db = () => (client ??= neon(process.env.DATABASE_URL));

export async function getBoard() {
  const sql = db();
  const [members, tasks] = await sql.transaction([
    sql`SELECT m.id, m.name,
               (m.opening_balance + COALESCE(SUM(l.points), 0))::int AS balance
        FROM members m LEFT JOIN points_ledger l ON l.member_id = m.id
        GROUP BY m.id ORDER BY balance DESC, m.id`,
    sql`SELECT id, title, category, complexity, points, status, published_by, claimed_by
        FROM tasks ORDER BY status = 'completed', id`,
  ]);
  return { members, tasks };
}

// Each action is one statement, so two people cannot both succeed.
export async function publishTask({ title, category, complexity, member }) {
  const points = POINTS[category]?.[complexity];
  const clean = String(title ?? '').trim().slice(0, 120);
  if (!points || !clean) return false;
  await db()`INSERT INTO tasks (title, category, complexity, points, published_by)
             VALUES (${clean}, ${category}, ${complexity}, ${points}, ${member})`;
  return true;
}

export async function claimTask(id, member) {
  const rows = await db()`UPDATE tasks SET status = 'claimed', claimed_by = ${member}
    WHERE id = ${id} AND status = 'open' AND published_by <> ${member} RETURNING id`;
  return rows.length === 1;
}

export async function releaseTask(id, member) {
  const rows = await db()`UPDATE tasks SET status = 'open', claimed_by = NULL
    WHERE id = ${id} AND status = 'claimed' AND claimed_by = ${member} RETURNING id`;
  return rows.length === 1;
}

export async function completeTask(id, member) {
  const rows = await db()`WITH done AS (
      UPDATE tasks SET status = 'completed'
      WHERE id = ${id} AND status = 'claimed' AND claimed_by = ${member}
      RETURNING id, claimed_by, points)
    INSERT INTO points_ledger (task_id, member_id, points)
    SELECT id, claimed_by, points FROM done RETURNING id`;
  return rows.length === 1;
}

export async function getMemberByUser(userId) {
  const [member] = await db()`SELECT id, name FROM members WHERE user_id = ${userId}`;
  return member ?? null;
}

export async function getFreeMembers() {
  return db()`SELECT id, name FROM members WHERE user_id IS NULL ORDER BY id`;
}

// Takes over an existing member only if no account holds it yet.
export async function linkMember(userId, memberId) {
  const rows = await db()`UPDATE members SET user_id = ${userId}
    WHERE id = ${memberId} AND user_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM members WHERE user_id = ${userId})
    RETURNING id`;
  return rows.length === 1;
}

export async function createMember(userId, name) {
  const rows = await db()`INSERT INTO members (id, name, user_id)
    VALUES (${crypto.randomUUID()}, ${String(name).trim().slice(0, 40) || 'שותף/ה'}, ${userId})
    ON CONFLICT (user_id) DO NOTHING RETURNING id`;
  return rows.length === 1;
}
