// "Not in the flat": a member who is away for a while is frozen. Their open claims go back to the
// board, they cannot take or publish chores, and they are not asked to arbitrate. Points stay.

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' }).format(new Date());
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

/** Who in the household is away now: { memberId: 'YYYY-MM-DD' (last day away) }. */
export async function awayNow(sql, householdId) {
  const rows = await sql`SELECT id, vacation_until::text AS until FROM members
    WHERE household_id = ${householdId} AND vacation_until >= (now() AT TIME ZONE 'Asia/Jerusalem')::date`;
  return Object.fromEntries(rows.map((r) => [r.id, r.until]));
}

// A month counts as a vacation month from this many days away in it.
export const AWAY_DAYS = 14;

/** Map of member id to the Set of 'YYYY-MM' months the member spent mostly on vacation. */
export async function awayMonths(sql, householdId) {
  const rows = await sql`SELECT p.member_id, to_char(d, 'YYYY-MM') AS month FROM away_periods p
    JOIN members m ON m.id = p.member_id
    CROSS JOIN LATERAL generate_series(p.starts::timestamp, p.ends::timestamp, interval '1 day') AS d
    WHERE m.household_id = ${householdId} GROUP BY 1, 2 HAVING count(DISTINCT d) >= ${AWAY_DAYS}`;
  const months = new Map();
  for (const r of rows) months.set(r.member_id, (months.get(r.member_id) ?? new Set()).add(r.month));
  return months;
}

/** Starts, extends (a date) or ends (null) the member's time away. Returns false for a bad date. */
export async function setAway(sql, me, until) {
  const day = today();
  if (until !== null && (!isDate(until) || until < day)) return false;
  const [{ away }] = await sql`SELECT coalesce(vacation_until >= ${day}::date, false) AS away FROM members WHERE id = ${me.id}`;

  if (until === null) {
    await sql.transaction([
      // A stretch that started today never happened; an older one ended yesterday.
      sql`DELETE FROM away_periods WHERE member_id = ${me.id} AND starts >= ${day}::date`,
      sql`UPDATE away_periods SET ends = ${day}::date - 1 WHERE member_id = ${me.id} AND ends >= ${day}::date`,
      sql`UPDATE members SET vacation_until = NULL WHERE id = ${me.id}`,
      ...(away ? [sql`INSERT INTO events (household_id, member_id, type) VALUES (${me.household_id}, ${me.id}, 'back')`] : []),
    ]);
    return true;
  }

  const note = `עד ${until.split('-').reverse().join('/')}`;
  await sql.transaction([
    sql`UPDATE members SET vacation_until = ${until}::date WHERE id = ${me.id}`,
    sql`UPDATE away_periods SET ends = ${until}::date WHERE member_id = ${me.id} AND ends >= ${day}::date`,
    sql`INSERT INTO away_periods (member_id, starts, ends) SELECT ${me.id}, ${day}::date, ${until}::date
      WHERE NOT EXISTS (SELECT 1 FROM away_periods WHERE member_id = ${me.id} AND ends >= ${day}::date)`,
    // The same reset as releasing a chore by hand. Chores already sent for checking stay as they are.
    sql`WITH released AS (
        UPDATE tasks SET status = 'open', claimed_by = NULL, after_photo_id = NULL, verdict_note = NULL, appealed = false,
          arbiter_id = NULL, arbiter_note = NULL, helpers = '{}', sharing = false,
          points = coalesce(base_points, points), available_at = now(), claimed_at = NULL, votes = '{}'
        WHERE household_id = ${me.household_id} AND claimed_by = ${me.id} AND status IN ('claimed', 'rejected')
        RETURNING id)
      INSERT INTO events (household_id, task_id, member_id, type) SELECT ${me.household_id}, id, ${me.id}, 'released' FROM released`,
    sql`UPDATE tasks SET helpers = array_remove(helpers, ${me.id}::text)
      WHERE household_id = ${me.household_id} AND status = 'claimed' AND ${me.id} = ANY(helpers)`,
    // With no arbiter, any other member may decide.
    sql`UPDATE tasks SET arbiter_id = NULL WHERE household_id = ${me.household_id} AND arbiter_id = ${me.id} AND status = 'needs_review'`,
    sql`DELETE FROM swaps WHERE ${me.id} IN (sender, recipient)`,
    ...(away ? [] : [sql`INSERT INTO events (household_id, member_id, type, note) VALUES (${me.household_id}, ${me.id}, 'away', ${note})`]),
  ]);
  return true;
}

// What an away member cannot do. Reviewing stays open, so a two-person home is never stuck.
const FROZEN = /^\/api\/(ai\/analyze|tasks|tasks\/\d+\/(claim|join|vote)|pilot\/(templates|swaps))$/;

export const freeze = (sql, features) => async (c, next) => {
  if (c.req.method === 'POST' && FROZEN.test(c.req.path) && (await features()).vacation) {
    const [away] = await sql`SELECT 1 FROM members WHERE user_id = ${c.get('userId')}
      AND vacation_until >= (now() AT TIME ZONE 'Asia/Jerusalem')::date`;
    if (away) return c.json({ error: 'away' }, 409);
  }
  await next();
};
