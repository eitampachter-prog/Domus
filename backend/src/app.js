import { pilot } from './pilot.js';
import { operations } from './operations.js';
import { guide } from './guide.js';
import { randomInt, randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { CATEGORIES, COMPLEXITIES, pointsFor, withinOneLevel } from './points.js';
import { achievementsFor } from './achievements.js';
import { LEVEL_STEP, TITLES, levelFor } from './levels.js';
import { LOSER_PENALTY, WINNER_BONUS, standings } from './monthly.js';
import { awayMonths, awayNow, freeze } from './away.js';
import { MAX_PHOTO_BYTES, fromBytea, sniffMime, toHex } from './photo.js';

const MAX_UNRELATED_PER_HOUR = 5;
const DISPUTE_DAYS = 7;
const AUTO_NOTE = 'אושר אוטומטית: אין כרגע שותף אחר שיכול לבדוק';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
const clean = (value, max) => String(value ?? '').trim().slice(0, max);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @param {{ sql: any, verify: (token: string) => Promise<{id: string}>, ai: any }} deps
 */
// allowSelfClaim is a test switch for dev environments only: it lets one person try the whole flow alone.
export function createApp({ sql, verify, ai, platformAdmins = new Set((process.env.DOMUS_ADMIN_IDS || '').split(',').map(x => x.trim()).filter(Boolean)), allowSelfClaim = false, sendPush }) {
  const app = new Hono();
  const ops = operations({sql,ai,platformAdmins});
  app.get('/health', (c) => c.json({ ok: true }));

  const api = new Hono();
  const fail = (c, status, error) => c.json({ error }, status);

  // Every /api request needs a valid Neon Auth token.
  api.use('*', async (c, next) => {
    const header = c.req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const user = token ? await verify(token).catch(() => null) : null;
    if (!user) return fail(c, 401, 'unauthorized');
    c.set('userId', user.id);
    await sql`INSERT INTO visitors(uid) VALUES(${user.id}) ON CONFLICT(uid) DO UPDATE
      SET last_seen=now() WHERE visitors.last_seen<now()-interval '1 hour'`;
    if (!platformAdmins.has(user.id)) {
      const [blocked] = await sql`SELECT 1 FROM members WHERE user_id=${user.id} AND suspended`;
      if (blocked) return fail(c,403,'suspended');
    }
    await next();
    if (c.res.status >= 500 && !c.error) await ops.incident(c,c.res.status);
  });

  // Routes that act inside a household resolve the member from the token, never from input.
  const member = async (c, next) => {
    const [me] = await sql`SELECT id, name, household_id, is_admin FROM members WHERE user_id = ${c.get('userId')}`;
    if (!me) return fail(c, 403, 'no_household');
    c.set('me', me);
    await next();
  };

  // One fixed query with optional filters (Neon's tagged template cannot be composed).
  // `reviewer` keeps only the chores this member may decide: the arbiter's own, or ones with no arbiter.
  const tasksOf = (hid, { id = null, status = null, notClaimedBy = null, reviewer = null, limit = null } = {}) => sql`
    SELECT t.id, t.title, t.category, t.complexity, domus_offer(t) AS points,
      coalesce(t.base_points,t.points) AS original_points, t.due_on::text, t.repeat_days,
      t.available_at, t.demand_bonus, t.prior_wait_days, domus_bonus(t) AS bonus_pct, t.available_at > now() AS scheduled, t.sharing, t.helpers,
      ARRAY(SELECT name FROM members WHERE id = ANY(t.helpers) ORDER BY array_position(t.helpers,id)) AS helper_names,
      (SELECT count(*)::int FROM jsonb_object_keys(t.votes)) AS vote_count, t.status, t.area, t.appealed, t.disputed_by,
      t.verdict_note, t.published_by, t.claimed_by, t.before_photo_id, t.after_photo_id, t.created_at,
      (SELECT analysis->>'alt' FROM photos WHERE id = t.before_photo_id) AS before_alt,
      (SELECT analysis->>'alt' FROM photos WHERE id = t.after_photo_id) AS after_alt,
      t.arbiter_id, t.arbiter_note, pm.name AS published_by_name, pm.left_at IS NOT NULL AS publisher_left, cm.name AS claimed_by_name, am.name AS arbiter_name
    FROM tasks t JOIN members pm ON pm.id = t.published_by
      LEFT JOIN members cm ON cm.id = t.claimed_by LEFT JOIN members am ON am.id = t.arbiter_id
    WHERE t.household_id = ${hid}
      AND (${id}::int IS NOT NULL OR t.available_at <= now())
      AND (${id}::int IS NULL OR t.id = ${id})
      AND (${status}::text IS NULL OR t.status = ${status})
      AND (${notClaimedBy}::text IS NULL OR (t.claimed_by <> ${notClaimedBy} AND ${notClaimedBy} <> ALL(t.helpers)))
        AND (${reviewer}::text IS NULL OR ((t.arbiter_id IS NULL OR t.arbiter_id = ${reviewer})
        AND t.disputed_by IS DISTINCT FROM ${reviewer}))
    ORDER BY t.id DESC LIMIT ${limit}::int`;
  const oneTask = async (hid, id) => (await tasksOf(hid, { id }))[0] ?? null;
  const log = async (hid, taskId, memberId, type, note = null) => {
    await sql`INSERT INTO events (household_id, task_id, member_id, type, note) VALUES (${hid}, ${taskId}, ${memberId}, ${type}, ${note})`;
    await experiments.notify(hid,memberId,type,{task:taskId}).catch(()=>{});
  };
  const tell = (hid, who, type, to, task) => experiments.notify(hid,who,type,{to,task}).catch(()=>{});
  const experiments=pilot({sql,api,app,member,log,sendPush});
  api.use('*',freeze(sql,experiments.features));
  api.use('/tasks/*',async (c,next)=>{
    const flags=await experiments.features();
    c.set('flags',flags);
    const key={vote:'votes',share:'sharing',join:'sharing'}[c.req.path.split('/').at(-1)];
    if(key&&!flags[key])return fail(c,403,'disabled');
    await next();
  });
  const taskId = (c) => (/^\d{1,9}$/.test(c.req.param('id')) ? Number(c.req.param('id')) : null);

  // ---- who am I -------------------------------------------------------------------
  api.get('/me', async (c) => {
    const [me] = await sql`
      SELECT m.id, m.name, m.is_admin, m.avatar_photo_id AS avatar, h.id AS household_id, h.name AS household_name,
        h.photo_id AS household_photo
      FROM members m JOIN households h ON h.id = m.household_id WHERE m.user_id = ${c.get('userId')}`;
    return c.json({ me: me ?? null });
  });

  api.patch('/me', member, async (c) => {
    const name = clean((await c.req.json().catch(() => ({}))).name, 40);
    if (!name) return fail(c, 400, 'invalid');
    await sql`UPDATE members SET name = ${name} WHERE id = ${c.get('me').id}`;
    return c.json({ ok: true });
  });

  // ---- leaving a home and deleting an account -------------------------------------------
  // Both run as one database function (see migration 014), so a failure in the middle changes nothing.
  api.post('/household/leave', member, async (c) => {
    const [{ outcome }] = await sql`SELECT leave_home(${c.get('userId')}) AS outcome`;
    return outcome ? c.json({ outcome }) : fail(c, 409, 'not_allowed');
  });

  // Deletes the home for everyone in it, so only its admin may (see migration 015).
  api.delete('/household', member, async (c) => {
    if (!c.get('me').is_admin) return fail(c, 403, 'admin_only');
    const [{ outcome }] = await sql`SELECT delete_home(${c.get('userId')}) AS outcome`;
    return outcome ? c.json({ outcome }) : fail(c, 409, 'not_allowed');
  });

  // Also for someone who signed up and never joined a home.
  api.delete('/me', async (c) => {
    const [{ outcome }] = await sql`SELECT erase_account(${c.get('userId')}) AS outcome`;
    return c.json({ outcome });
  });
  // Someone who came back uses the login again, so the team must not remove it.
  const keepLogin = (userId) => sql`DELETE FROM account_deletions WHERE uid = ${userId}`;

  // ---- profile pictures --------------------------------------------------------------
  // A replaced picture is deleted, unless a chore or another picture still uses it.
  const dropPicture = async (hid, id) => {
    if (!id) return;
    await sql`DELETE FROM photos WHERE id = ${id} AND household_id = ${hid}
      AND NOT EXISTS (SELECT 1 FROM tasks WHERE before_photo_id = ${id} OR after_photo_id = ${id} OR verification_prior_photo_id = ${id})
      AND NOT EXISTS (SELECT 1 FROM submissions WHERE photo_id = ${id})
      AND NOT EXISTS (SELECT 1 FROM members WHERE avatar_photo_id = ${id})
      AND NOT EXISTS (SELECT 1 FROM households WHERE photo_id = ${id})`;
  };
  // `photoId: null` removes the picture. A new one must be a photo this member uploaded.
  const picture = (current, save) => async (c) => {
    const me = c.get('me');
    const body = await c.req.json().catch(() => null);
    const id = body?.photoId;
    if (id !== null) {
      if (!UUID.test(String(id))) return fail(c, 400, 'invalid');
      const [mine] = await sql`SELECT 1 FROM photos WHERE id = ${id} AND household_id = ${me.household_id} AND uploaded_by = ${me.id}`;
      if (!mine) return fail(c, 404, 'not_found');
    }
    const [before] = await current(me);
    await save(me, id);
    if (before?.id !== id) await dropPicture(me.household_id, before?.id);
    return c.json({ ok: true });
  };
  // Each member sets their own picture. Any member can set the home's picture.
  api.put('/me/picture', member, picture(
    (me) => sql`SELECT avatar_photo_id AS id FROM members WHERE id = ${me.id}`,
    (me, id) => sql`UPDATE members SET avatar_photo_id = ${id} WHERE id = ${me.id}`));
  api.put('/household/picture', member, picture(
    (me) => sql`SELECT photo_id AS id FROM households WHERE id = ${me.household_id}`,
    (me, id) => sql`UPDATE households SET photo_id = ${id} WHERE id = ${me.household_id}`));

  // ---- households -----------------------------------------------------------------
  api.post('/households', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const name = clean(body.name, 60);
    const myName = clean(body.memberName, 40);
    if (!name || !myName) return fail(c, 400, 'invalid');
    for (let attempt = 0; attempt < 5; attempt++) {
      const id = randomUUID();
      try {
        await sql.transaction([
          sql`INSERT INTO households (id, name, invite_code) VALUES (${id}, ${name}, ${newCode()})`,
          sql`INSERT INTO members (id, name, household_id, user_id, is_admin) VALUES (${randomUUID()}, ${myName}, ${id}, ${c.get('userId')}, true)`,
          keepLogin(c.get('userId')),
        ]);
        return c.json({ ok: true }, 201);
      } catch (e) {
        if (String(e.message).includes('members_user_id_key')) return fail(c, 409, 'already_member');
        if (!String(e.message).includes('invite_code')) throw e;
      }
    }
    return fail(c, 500, 'try_again');
  });

  api.get('/households/preview', async (c) => {
    const [h] = await sql`SELECT id, name FROM households WHERE invite_code = ${clean(c.req.query('code'), 20).toUpperCase()}`;
    if (!h) return fail(c, 404, 'bad_code');
    const free = await sql`SELECT id, name FROM members WHERE household_id = ${h.id} AND user_id IS NULL AND left_at IS NULL ORDER BY name`;
    return c.json({ household: h, free });
  });

  api.post('/households/join', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const [h] = await sql`SELECT id FROM households WHERE invite_code = ${clean(body.code, 20).toUpperCase()}`;
    if (!h) return fail(c, 404, 'bad_code');
    const userId = c.get('userId');
    let ok;
    if (body.member && body.member !== 'new') {
      ok = (await sql`UPDATE members SET user_id = ${userId}
        WHERE id = ${String(body.member)} AND household_id = ${h.id} AND user_id IS NULL AND left_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM members WHERE user_id = ${userId}) RETURNING id`).length === 1;
    } else {
      const name = clean(body.name, 40);
      if (!name) return fail(c, 400, 'invalid');
      ok = (await sql`INSERT INTO members (id, name, household_id, user_id) VALUES (${randomUUID()}, ${name}, ${h.id}, ${userId})
        ON CONFLICT (user_id) DO NOTHING RETURNING id`).length === 1;
    }
    if (!ok) return fail(c, 409, 'unavailable');
    await keepLogin(userId);
    return c.json({ ok: true });
  });

  api.get('/household', member, async (c) => {
    const { household_id: hid } = c.get('me');
    const [h] = await sql`SELECT id, name, invite_code, photo_id AS photo FROM households WHERE id = ${hid}`;
    const members = await sql`SELECT id, name, is_admin, avatar_photo_id AS avatar FROM members WHERE household_id = ${hid} AND left_at IS NULL ORDER BY created_at, name`;
    const away = (await experiments.features()).vacation ? await awayNow(sql, hid) : {};
    return c.json({ household: h, members, away });
  });

  // A roommate's basic card: name, join date and their own latest actions. Verdicts of a check
  // (rejected, retake) are left out, so the card never reads as a judgment of the person.
  api.get('/members/:id', member, async (c) => {
    const { household_id: hid } = c.get('me');
    const id = clean(c.req.param('id'), 64);
    const [person] = await sql`SELECT id, name, created_at FROM members WHERE id = ${id} AND household_id = ${hid} AND left_at IS NULL`;
    if (!person) return fail(c, 404, 'not_found');
    const events = await sql`
      SELECT e.id, e.type, CASE WHEN e.type = 'note' THEN e.note END AS note, e.created_at, e.task_id,
        ${person.name}::text AS member_name, t.title AS task_title
      FROM events e LEFT JOIN tasks t ON t.id = e.task_id
      WHERE e.household_id = ${hid}
        AND (e.member_id = ${id} OR (e.type = 'completed' AND ${id} = ANY(t.helpers)))
        AND e.type IN ('published', 'claimed', 'released', 'cancelled', 'submitted', 'completed',
          'joined_task', 'left_task', 'swapped', 'review_approved', 'note')
      ORDER BY e.id DESC LIMIT 5`;
    return c.json({ member: person, events });
  });

  api.post('/household/rotate-code', member, async (c) => {
    const me = c.get('me');
    if (!me.is_admin) return fail(c, 403, 'admin_only');
    await sql`UPDATE households SET invite_code = ${newCode()} WHERE id = ${me.household_id}`;
    return c.json({ ok: true });
  });

  // ---- dashboard, board, ledger, activity -------------------------------------------
  // A member's balance is this month's score (see monthly.js).
  const leaderboard = async (hid) => {
    const [members, earned, [now], away] = await Promise.all([
      sql`SELECT id, name, is_admin, opening_balance, avatar_photo_id AS avatar,
        to_char(created_at AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS joined,
        to_char(left_at AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS "left" FROM members WHERE household_id = ${hid}`,
      sql`SELECT l.member_id, to_char(l.created_at AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS month, sum(l.points)::int AS points
        FROM points_ledger l JOIN members m ON m.id = l.member_id WHERE m.household_id = ${hid} GROUP BY 1, 2`,
      sql`SELECT to_char(now() AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS month`,
      awayMonths(sql, hid),
    ]);
    const board = standings(members.map(m => ({ ...m, away: away.get(m.id) })), earned, now.month);
    // Levels count every month, so the title survives the monthly reset.
    const lifetime = new Map(members.map((m) => [m.id, m.opening_balance]));
    for (const e of earned) lifetime.set(e.member_id, lifetime.get(e.member_id) + e.points);
    return { ...board, members: board.members.map((m) => ({ ...m, level: levelFor(lifetime.get(m.id)) })) };
  };
  const activity = (hid, limit) => sql`
    SELECT e.id, e.type, e.note, e.created_at, e.task_id, m.name AS member_name, t.title AS task_title
    FROM events e LEFT JOIN members m ON m.id = e.member_id LEFT JOIN tasks t ON t.id = e.task_id
    WHERE e.household_id = ${hid} ORDER BY e.id DESC LIMIT ${limit}`;

  api.get('/dashboard', member, async (c) => {
    const me = c.get('me');
    await approveStuck(me.household_id);
    const [{ members, month, last }, [done], open, events, [review], alerts, scheduled] = await Promise.all([
      leaderboard(me.household_id),
      sql`SELECT count(*)::int AS n FROM points_ledger WHERE member_id = ${me.id}`,
      tasksOf(me.household_id, { status: 'open', limit: 5 }),
      activity(me.household_id, 5),
      sql`SELECT count(*)::int AS n FROM tasks WHERE household_id = ${me.household_id} AND status = 'needs_review' AND claimed_by <> ${me.id}
        AND ${me.id} <> ALL(helpers) AND (arbiter_id IS NULL OR arbiter_id = ${me.id}) AND disputed_by IS DISTINCT FROM ${me.id}`,
      // `personal` marks what happened to this member: their chore was taken or done, or their work disputed.
      sql`SELECT e.id,e.task_id,e.type,t.title,m.name,
          CASE WHEN e.type='claimed' AND t.published_by=${me.id} THEN 'claimed'
               WHEN e.type='submitted' AND t.published_by=${me.id} THEN 'performed'
               WHEN e.type='appealed' AND e.member_id<>t.claimed_by
                 AND (t.claimed_by=${me.id} OR ${me.id}=ANY(t.helpers)) THEN 'disputed' END AS personal
          FROM events e JOIN tasks t ON t.id=e.task_id
          LEFT JOIN members m ON m.id=e.member_id
          WHERE e.household_id=${me.household_id} AND e.id > (SELECT seen_event FROM members WHERE id=${me.id})
          AND (e.member_id IS DISTINCT FROM ${me.id} OR e.type='arbiter_assigned')
          AND NOT (e.type='submitted' AND t.published_by=${me.id} AND t.status IN ('claimed','pending_verification'))
          ORDER BY e.id LIMIT 30`,
      sql`SELECT id,title,available_at FROM tasks WHERE household_id=${me.household_id}
          AND status='open' AND available_at>now() ORDER BY available_at`,
    ]);
    const flags=await experiments.features();
    const [person]=await sql`SELECT preferences,vacation_until >= (now() AT TIME ZONE 'Asia/Jerusalem')::date AS away FROM members WHERE id=${me.id}`;
    const away=flags.vacation?await awayNow(sql,me.household_id):{};
    return c.json({ away, me, members, completed: done.n, month, lastMonth: last, stakes: { bonus: WINNER_BONUS, penalty: LOSER_PENALTY }, open, events, flags, preferences:flags.preferences?person.preferences:{}, alerts:flags.alerts&&!(flags.vacation&&person.away)?alerts:[], scheduled, developer: platformAdmins.has(c.get('userId')), toReview: review.n });
  });

  api.get('/tasks', member, async (c) => {
    await approveStuck(c.get('me').household_id);
    return c.json({ tasks: await tasksOf(c.get('me').household_id, { status: c.req.query('status') ?? null }) });
  });

  // Chores completed in the last DISPUTE_DAYS days, including any whose completion is being disputed.
  // can_dispute: a member who did not do the chore may ask for another look, once, and only when
  // someone other than them and the doers has an account and can decide.
  const recentlyDone = (hid, meId, { id = null, limit = 5 } = {}) => sql`
    SELECT t.id, t.title, t.category, domus_offer(t) AS points, t.status, l.completed_at,
      cm.name AS claimed_by_name,
      (t.status = 'completed' AND t.disputed_at IS NULL AND t.claimed_by <> ${meId} AND ${meId} <> ALL(t.helpers)
        AND EXISTS (SELECT 1 FROM members m WHERE m.household_id = t.household_id AND m.user_id IS NOT NULL
          AND NOT m.suspended AND m.id <> ${meId} AND m.id <> t.claimed_by AND m.id <> ALL(t.helpers))) AS can_dispute
    FROM tasks t JOIN members cm ON cm.id = t.claimed_by
      JOIN (SELECT task_id, max(created_at) AS completed_at FROM points_ledger GROUP BY task_id) l ON l.task_id = t.id
    WHERE t.household_id = ${hid} AND (${id}::int IS NULL OR t.id = ${id})
      AND (t.status = 'completed' OR (t.status = 'needs_review' AND t.disputed_by IS NOT NULL))
      AND l.completed_at > now() - make_interval(days => ${DISPUTE_DAYS}::int)
    ORDER BY l.completed_at DESC, t.id DESC LIMIT ${limit}::int`;

  api.get('/tasks/recent', member, async (c) => {
    const me = c.get('me');
    return c.json({ tasks: await recentlyDone(me.household_id, me.id), days: DISPUTE_DAYS });
  });

  const recoverVerification = (id, hid, claimant) => sql`UPDATE tasks
    SET status = verification_prior_status, after_photo_id = verification_prior_photo_id,
        verdict_note = verification_prior_note, verification_token = NULL,
        verification_deadline = NULL, verification_prior_status = NULL,
        verification_prior_photo_id = NULL, verification_prior_note = NULL
    WHERE id = ${id} AND household_id = ${hid} AND claimed_by = ${claimant}
      AND status = 'pending_verification' AND verification_deadline <= now()`;

  api.get('/tasks/:id', member, async (c) => {
    const id = taskId(c);
    const me = c.get('me');
    if (id) await recoverVerification(id, me.household_id, me.id);
    await approveStuck(me.household_id);
    const task = id && (await oneTask(me.household_id, id));
    if (!task) return fail(c, 404, 'not_found');
    const events = await sql`SELECT e.type, e.note, e.created_at, m.name AS member_name FROM events e
      LEFT JOIN members m ON m.id = e.member_id WHERE e.task_id = ${id} ORDER BY e.id`;
    const submissions = await sql`SELECT s.photo_id,s.outcome,s.note,s.created_at,m.name,
        (SELECT analysis->>'alt' FROM photos WHERE id=s.photo_id) AS alt
      FROM submissions s JOIN members m ON m.id=s.member_id WHERE task_id=${id} ORDER BY s.id DESC`;
    const flags=await experiments.features();
    // Which of this task's Before/After photos this member uploaded, so the page can offer deleting them.
    const ownPhotos = await sql`SELECT id FROM photos WHERE uploaded_by = ${me.id} AND id IN (
      SELECT before_photo_id FROM tasks WHERE id = ${id} UNION SELECT after_photo_id FROM tasks WHERE id = ${id})`;
    const [recent] = task.status === 'completed' ? await recentlyDone(me.household_id, me.id, { id }) : [];
    const away = flags.vacation && Boolean((await awayNow(sql, me.household_id))[me.id]);
    return c.json({ away, task, events, flags, canDispute: Boolean(recent?.can_dispute), submissions:flags.history?submissions:[], me, selfClaim: allowSelfClaim,
      ownPhotoIds: ownPhotos.map((p) => p.id) });
  });

  api.get('/ledger', member, async (c) => {
    const me = c.get('me');
    await approveStuck(me.household_id);
    // The balance includes every entry of the month, even when only the latest 100 are visible.
    const [board, [counts], entries] = await Promise.all([
      leaderboard(me.household_id),
      sql`SELECT count(*)::int AS count, count(*) FILTER (WHERE created_at >=
          date_trunc('month', now() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem')::int AS "monthCount"
        FROM points_ledger WHERE member_id = ${me.id}`,
      sql`SELECT l.id, l.points, l.created_at, t.id AS task_id, t.title FROM points_ledger l
        JOIN tasks t ON t.id = l.task_id WHERE l.member_id = ${me.id} AND l.created_at >=
          date_trunc('month', now() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem'
        ORDER BY l.id DESC LIMIT 100`,
    ]);
    const { opening, carry, balance, rank } = board.members.find((m) => m.id === me.id);
    return c.json({ month: board.month, history: board.history, opening, carry, balance, rank, ...counts, entries });
  });

  api.get('/activity', member, async (c) => {
    const hid = c.get('me').household_id;
    const [members, events, done] = await Promise.all([
      leaderboard(hid).then(board => board.members),
      activity(hid, 50),
      sql`SELECT person AS member_id, count(DISTINCT tasks.id)::int AS n FROM tasks
          CROSS JOIN LATERAL unnest(array_prepend(claimed_by,helpers)) AS person
          WHERE household_id = ${hid} AND status = 'completed' GROUP BY GROUPING SETS ((person),())`,
    ]);
    const counts = new Map(done.map(d => [d.member_id, d.n]));
    const away = (await experiments.features()).vacation ? await awayNow(sql, hid) : {};
    return c.json({ away, total: counts.get(null), members: members.map(m => ({ ...m, completed: counts.get(m.id) ?? 0 })), events });
  });

  // Chores completed per day over the last seven days, Israel time. Only the home's total is
  // returned, with no member names, so the graph cannot turn into a ranking.
  api.get('/activity/week', member, async (c) => {
    const days = await sql`
      WITH today AS (SELECT (now() AT TIME ZONE 'Asia/Jerusalem')::date AS d),
      done AS (
        SELECT (l.created_at AT TIME ZONE 'Asia/Jerusalem')::date AS d, count(DISTINCT l.task_id)::int AS n
        FROM points_ledger l JOIN tasks t ON t.id = l.task_id
        WHERE t.household_id = ${c.get('me').household_id} GROUP BY 1)
      SELECT to_char(today.d - ago, 'YYYY-MM-DD') AS day, coalesce(done.n, 0) AS completed
      FROM today CROSS JOIN generate_series(6, 0, -1) AS ago LEFT JOIN done ON done.d = today.d - ago
      ORDER BY ago DESC`;
    return c.json({ days });
  });

  // The signed-in person's own milestones: chores completed where they claimed or helped.
  // Only a count goes out, no points and no other member's data.
  api.get('/achievements', member, async (c) => {
    const me = c.get('me');
    const [row] = await sql`
      SELECT count(DISTINCT t.id)::int AS n FROM tasks t
      WHERE t.household_id = ${me.household_id} AND t.status = 'completed'
        AND (t.claimed_by = ${me.id} OR ${me.id} = ANY(t.helpers))`;
    return c.json(achievementsFor(row?.n ?? 0));
  });

  // ---- photos -----------------------------------------------------------------------
  api.post('/photos', member, bodyLimit({ maxSize: MAX_PHOTO_BYTES, onError: (c) => fail(c, 413, 'too_large') }), async (c) => {
    const bytes = Buffer.from(await c.req.arrayBuffer());
    const mime = sniffMime(bytes);
    if (!mime) return fail(c, 415, 'not_an_image');
    const me = c.get('me');
    const [photo] = await sql`INSERT INTO photos (household_id, uploaded_by, mime, data)
      VALUES (${me.household_id}, ${me.id}, ${mime}, ${toHex(bytes)}::bytea) RETURNING id`;
    return c.json({ id: photo.id }, 201);
  });

  const loadPhoto = async (hid, id) => {
    if (!UUID.test(String(id))) return null;
    const [p] = await sql`SELECT id, uploaded_by, mime, data, analysis FROM photos WHERE id = ${id} AND household_id = ${hid}`;
    return p ? { ...p, data: fromBytea(p.data) } : null;
  };

  // Photos are private to the household: the member's household must own the photo.
  api.get('/photos/:id', member, async (c) => {
    const photo = await loadPhoto(c.get('me').household_id, c.req.param('id'));
    if (!photo) return fail(c, 404, 'not_found');
    return new Response(photo.data, { headers: {
      'content-type': photo.mime, 'cache-control': 'private, max-age=300',
      'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
    } });
  });

  // The AI is for chores only. After a few unrelated photos in an hour, it stops answering this
  // member until the hour passes. Chores can still be published from a template.
  const aiPaused = async (me) => {
    const [row] = await sql`SELECT count(*)::int AS n FROM photos WHERE uploaded_by = ${me.id}
      AND analysis->>'unrelated' = 'true' AND created_at > now() - interval '1 hour'`;
    return row.n >= MAX_UNRELATED_PER_HOUR;
  };

  // Only the member who uploaded a photo can delete it, and only once every chore that uses it is
  // closed (completed or cancelled). Points and the ledger stay; the photo and its copies are removed.
  api.delete('/photos/:id', member, async (c) => {
    const me = c.get('me');
    const id = c.req.param('id');
    if (!UUID.test(String(id))) return fail(c, 404, 'not_found');
    const [photo] = await sql`SELECT id, uploaded_by FROM photos WHERE id = ${id} AND household_id = ${me.household_id}`;
    if (!photo || photo.uploaded_by !== me.id) return fail(c, 404, 'not_found');
    const [busy] = await sql`
      SELECT 1 FROM tasks WHERE (before_photo_id = ${id} OR after_photo_id = ${id}) AND status NOT IN ('completed', 'cancelled')
      UNION ALL
      SELECT 1 FROM submissions s JOIN tasks t ON t.id = s.task_id WHERE s.photo_id = ${id} AND t.status NOT IN ('completed', 'cancelled')`;
    if (busy) return fail(c, 409, 'photo_in_use');
    await sql.transaction([
      sql`UPDATE tasks SET before_photo_id = NULL WHERE before_photo_id = ${id}`,
      sql`UPDATE tasks SET after_photo_id = NULL WHERE after_photo_id = ${id}`,
      sql`DELETE FROM submissions WHERE photo_id = ${id}`,
      sql`DELETE FROM photos WHERE id = ${id}`,
    ]);
    return c.json({ ok: true });
  });

  // What the uploader says is in the photo, for people who cannot see it. Kept with the photo, so
  // deleting the photo deletes it too.
  const describePhoto = async (photoId, text) => {
    const alt = clean(text, 200);
    if (alt) await sql`UPDATE photos SET analysis = coalesce(analysis, '{}'::jsonb) || jsonb_build_object('alt', ${alt}::text) WHERE id = ${photoId}`;
  };

  // ---- publishing -------------------------------------------------------------------
  api.post('/ai/analyze', member, async (c) => {
    const me = c.get('me');
    const photo = await loadPhoto(me.household_id, (await c.req.json().catch(() => ({}))).photoId);
    if (!photo || photo.uploaded_by !== me.id) return fail(c, 404, 'not_found');
    // A photo that was turned down keeps its answer, so sending it again does not use the AI again.
    if (photo.analysis?.retake && photo.analysis.reason) return c.json({ ...photo.analysis, demo: photo.analysis.demo ?? false });
    if (await aiPaused(me)) return fail(c, 429, 'ai_paused');
    let result;
    try { result = await ops.track('analyze',photo); } catch (e) { return e.message==='budget'?fail(c,429,'budget'):fail(c,502,'ai_unavailable'); }
    if (result.retake) result = { retake: true, ...(result.unrelated ? { unrelated: true } : {}), reason: result.reason, demo: result.demo ?? false };
    await sql`UPDATE photos SET analysis = ${JSON.stringify(result)}::jsonb WHERE id = ${photo.id}`;
    if (result.retake) return c.json(result);
    return c.json({ ...result, points: pointsFor(result.category, result.complexity) });
  });

  api.post('/tasks', member, async (c) => {
    const me = c.get('me');
    const body = await c.req.json().catch(() => ({}));
    const title = clean(body.title, 120);
    if (!title || !CATEGORIES.includes(body.category) || !COMPLEXITIES.includes(body.complexity)) return fail(c, 400, 'invalid');
    // A chore with no before photo (shopping, bills, a small errand). There is no AI estimate, so the
    // member picks the level, and the finished chore always goes to a human reviewer (see /submit).
    const noPhoto = body.noPhoto === true;
    const requestKey = body.requestKey;
    if (requestKey !== undefined && (!noPhoto || typeof requestKey !== 'string' ||
        requestKey.length !== 36 || !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(requestKey))) {
      return fail(c, 400, 'invalid_request_key');
    }
    const photo = noPhoto ? null : await loadPhoto(me.household_id, body.photoId);
    if (!noPhoto) {
      if (!photo || photo.uploaded_by !== me.id) return fail(c, 400, 'photo_required');
      const [used] = await sql`SELECT 1 FROM tasks WHERE before_photo_id = ${photo.id} OR after_photo_id = ${photo.id}`;
      if (used) return fail(c, 400, 'photo_used');
      // Points come from the AI estimate the user may move one level, so the photo must have been analysed.
      // A photo that only has a description (an old After photo) was not analysed either.
      if (!photo.analysis?.complexity && !photo.analysis?.retake) return fail(c, 400, 'analysis_required');
      if (photo.analysis?.unrelated) return fail(c, 400, 'not_a_chore');
      // A photo the AI could not read must be retaken, so the client cannot publish around that screen.
      if (photo.analysis?.retake) return fail(c, 400, 'retake_required');
      // The AI suggestion was stored with the photo, so the client cannot invent one.
      if (photo.analysis && !withinOneLevel(photo.analysis.complexity, body.complexity)) return fail(c, 400, 'too_far_from_suggestion');
    }
    const repeat = body.repeatDays || null;
    const due = body.dueOn || null;
    const area = clean(photo?.analysis?.area ?? body.area, 40) || null;
    const payload = requestKey && JSON.stringify({ title, category: body.category, complexity: body.complexity, area, repeat, due });
    const replay = async () => {
      const [existing] = await sql`SELECT id, publish_request_payload = ${payload}::jsonb AS matches
        FROM tasks WHERE household_id = ${me.household_id} AND published_by = ${me.id}
          AND publish_request_key = ${requestKey}`;
      if (!existing) return null;
      return existing.matches ? c.json({ id: existing.id }) : fail(c, 409, 'request_key_conflict');
    };
    if (requestKey) {
      const existing = await replay();
      if (existing) return existing;
    }
    const points = pointsFor(body.category, body.complexity);
    const flags=await experiments.features();
    if((body.repeatDays&&!flags.recurrence)||(body.dueOn&&!flags.deadlines))return fail(c,403,'disabled');
    if ((repeat && ![1,7,14,30].includes(repeat)) ||
        (due && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !Number.isFinite(Date.parse(due)) ||
          new Date(due).toISOString().slice(0,10) !== due || due < new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format())))
      return fail(c, 400, 'invalid_schedule');
    const photoId = photo?.id ?? null;
    const [duplicate] = await sql`SELECT t.id,t.before_photo_id FROM tasks t
      WHERE t.household_id=${me.household_id} AND t.status NOT IN ('completed','cancelled')
        AND (lower(trim(t.title))=lower(${title}) OR (${photoId}::uuid IS NOT NULL AND t.before_photo_id IN (
          SELECT p.id FROM photos p WHERE p.household_id=${me.household_id}
            AND p.fingerprint=(SELECT fingerprint FROM photos WHERE id=${photoId}))))
      ORDER BY t.id DESC LIMIT 1`;
    if (photo && duplicate?.before_photo_id === photo.id) return fail(c,409,'photo_used');
    if (flags.duplicates && duplicate && duplicate.id !== body.confirmDuplicate) {
      // The duplicate query can see a concurrent insert after the initial replay lookup.
      const existing = requestKey && await replay();
      return existing || c.json({error:'duplicate', duplicate:duplicate.id},409);
    }
    if (requestKey) {
      // Commit the task and its event together so a lost response cannot leave an unlogged task.
      const [task] = await sql`WITH inserted AS (
        INSERT INTO tasks (title, category, complexity, points, published_by, household_id, area,
          repeat_days, due_on, demand_bonus, publish_request_key, publish_request_payload)
        VALUES (${title}, ${body.category}, ${body.complexity}, ${points}, ${me.id}, ${me.household_id}, ${area},
          ${repeat}, ${due}, (SELECT demand_bonus FROM offer_settings), ${requestKey}, ${payload}::jsonb)
        ON CONFLICT (household_id, published_by, publish_request_key) WHERE publish_request_key IS NOT NULL
        DO NOTHING RETURNING id
      )
      INSERT INTO events (household_id, task_id, member_id, type)
        SELECT ${me.household_id}, id, ${me.id}, 'published' FROM inserted
        RETURNING task_id AS id`;
      if (!task) return await replay() || fail(c, 409, 'request_key_conflict');
      await tell(me.household_id, me.id, 'published', undefined, task.id);
      return c.json({ id: task.id }, 201);
    }
    const [task] = await sql`INSERT INTO tasks (title, category, complexity, points, published_by, household_id, area, before_photo_id, repeat_days, due_on, demand_bonus)
      VALUES (${title}, ${body.category}, ${body.complexity}, ${points}, ${me.id}, ${me.household_id}, ${area}, ${photoId}, ${repeat}, ${due}, (SELECT demand_bonus FROM offer_settings)) ON CONFLICT (before_photo_id) DO NOTHING RETURNING id`;
    if (!task) return fail(c, 409, 'photo_used');
    if (photo) await describePhoto(photo.id, body.photoAlt);
    await log(me.household_id, task.id, me.id, 'published');
    return c.json({ id: task.id }, 201);
  });

  // ---- lifecycle --------------------------------------------------------------------
  // Each transition is one conditional UPDATE, so two people cannot both succeed.
  const transition = (type, run) => async (c) => {
    const id = taskId(c);
    const me = c.get('me');
    if (!id) return fail(c, 404, 'not_found');
    const changed = await run(id, me, c);
    if (!changed) return fail(c, 409, 'not_allowed');
    await log(me.household_id, id, me.id, type);
    if (type === 'claimed') {
      const [{ published_by: publisher }] = await sql`SELECT published_by FROM tasks WHERE id = ${id}`;
      await tell(me.household_id, me.id, 'claimed', [publisher], id);
    }
    return c.json({ task: await oneTask(me.household_id, id) });
  };

  api.post('/tasks/:id/vote', member, transition('voted', async (id,me,c) => {
    const vote = (await c.req.json().catch(() => ({}))).vote;
    if (![-1,0,1].includes(vote)) return false;
    return (await sql`UPDATE tasks SET votes=votes || jsonb_build_object(${me.id}::text,${vote}::int)
      WHERE id=${id} AND household_id=${me.household_id} AND status='open' AND available_at<=now()
        AND published_by<>${me.id} AND votes->>${me.id} IS DISTINCT FROM ${String(vote)} RETURNING id`).length;
  }));

  api.post('/tasks/:id/share', member, transition('shared', async (id,me) => (await sql`
    UPDATE tasks SET sharing=NOT sharing WHERE id=${id} AND household_id=${me.household_id}
    AND status='claimed' AND claimed_by=${me.id} RETURNING id`).length));

  api.post('/tasks/:id/join', member, transition('joined_task', async (id,me) => (await sql`
    UPDATE tasks SET helpers=array_append(helpers,${me.id}::text)
    WHERE id=${id} AND household_id=${me.household_id} AND status='claimed' AND sharing
    AND published_by<>${me.id} AND claimed_by<>${me.id} AND ${me.id}<>ALL(helpers)
    AND cardinality(helpers)+1<points RETURNING id`).length));

  api.post('/tasks/:id/leave', member, transition('left_task', async (id,me) => (await sql`
    UPDATE tasks SET helpers=array_remove(helpers,${me.id})
    WHERE id=${id} AND household_id=${me.household_id} AND status='claimed' AND ${me.id}=ANY(helpers) RETURNING id`).length));

  api.post('/tasks/:id/claim', member, transition('claimed', async (id, me) => (await sql`
    UPDATE tasks SET status = 'claimed', claimed_by = ${me.id}, claimed_at=now(), base_points=points, points=domus_offer(tasks)
    WHERE id = ${id} AND household_id = ${me.household_id} AND status = 'open' AND available_at<=now() AND (published_by <> ${me.id} OR ${allowSelfClaim}::boolean) RETURNING id`).length === 1));

  api.post('/tasks/:id/release', member, transition('released', async (id, me) => (await sql`
    UPDATE tasks SET status = 'open', claimed_by = NULL, after_photo_id = NULL, verdict_note = NULL, appealed = false,
      arbiter_id = NULL, arbiter_note = NULL, helpers='{}', sharing=false,
      points=coalesce(base_points,points), available_at=now(), claimed_at=NULL, votes='{}'
    WHERE id = ${id} AND household_id = ${me.household_id} AND status IN ('claimed', 'rejected') AND claimed_by = ${me.id} RETURNING id`).length === 1));

  // When the publisher has left the home, anyone may take their unclaimed chore off the board.
  api.post('/tasks/:id/cancel', member, transition('cancelled', async (id, me) => (await sql`
    UPDATE tasks SET status = 'cancelled'
    WHERE id = ${id} AND household_id = ${me.household_id} AND status IN ('open', 'claimed')
      AND (published_by = ${me.id} OR (status = 'open'
        AND EXISTS (SELECT 1 FROM members m WHERE m.id = tasks.published_by AND m.left_at IS NOT NULL))) RETURNING id`).length === 1));

  // An appeal is a dispute with the publisher, so it goes to an arbiter: a member who is neither the
  // publisher nor the person who did the chore. The member who has arbitrated least goes first, so
  // the role rotates. Only members with an account can be chosen, since others cannot decide.
  // With no such member (a two-person home) there is no arbiter and any other member may decide.
  // A short note on a chore. It is kept in the household history and sends no push.
  api.post('/tasks/:id/note', member, async (c) => {
    const id = taskId(c);
    const me = c.get('me');
    if (!id) return fail(c, 404, 'not_found');
    const body = await c.req.json().catch(() => null);
    const note = clean(body?.note, 280);
    if (!note) return fail(c, 400, 'empty_note');
    const [task] = await sql`SELECT id FROM tasks WHERE id = ${id} AND household_id = ${me.household_id}`;
    if (!task) return fail(c, 404, 'not_found');
    await log(me.household_id, id, me.id, 'note', note);
    return c.json({ ok: true });
  });

  api.post('/tasks/:id/appeal', member, async (c) => {
    const id = taskId(c);
    const me = c.get('me');
    if (!id) return fail(c, 404, 'not_found');
    const body = await c.req.json().catch(() => null);
    const note = clean(body?.note, 200) || null;
    const [task] = await sql`
      WITH changed AS (
        UPDATE tasks SET status = 'needs_review', appealed = true, arbiter_id = (
          SELECT m.id FROM members m
          WHERE m.household_id = tasks.household_id AND m.user_id IS NOT NULL AND NOT m.suspended
            AND (NOT ${c.get('flags').vacation} OR m.vacation_until IS NULL OR m.vacation_until<(now() AT TIME ZONE 'Asia/Jerusalem')::date)
            AND m.id <> tasks.published_by AND m.id <> tasks.claimed_by AND m.id<>ALL(tasks.helpers)
          ORDER BY (SELECT count(*) FROM tasks a WHERE a.arbiter_id = m.id), random() LIMIT 1)
        WHERE id = ${id} AND household_id = ${me.household_id} AND status = 'rejected' AND appealed = false AND claimed_by = ${me.id}
        RETURNING id, arbiter_id, household_id, claimed_by
      ), recorded AS (
        INSERT INTO events (household_id, task_id, member_id, type, note)
        SELECT household_id, id, claimed_by, 'appealed', ${note} FROM changed
      ) SELECT id, arbiter_id FROM changed`;
    if (!task) return fail(c, 409, 'not_allowed');
    if (await approveAlone(id, me.household_id, me.id)) return c.json({ task: await oneTask(me.household_id, id) });
    await experiments.notify(me.household_id,me.id,'appealed').catch(()=>{});
    if (task.arbiter_id) await log(me.household_id, id, task.arbiter_id, 'arbiter_assigned');
    return c.json({ task: await oneTask(me.household_id, id) });
  });

  // A dispute about a completed chore. The points stay until someone decides. The person who asked
  // cannot decide, so it goes to an arbiter when there is one, as an appeal does.
  api.post('/tasks/:id/dispute', member, async (c) => {
    const id = taskId(c);
    const me = c.get('me');
    if (!id) return fail(c, 404, 'not_found');
    const note = clean((await c.req.json().catch(() => null))?.note, 200);
    if (!note) return fail(c, 400, 'empty_note');
    const [seen] = await recentlyDone(me.household_id, me.id, { id });
    if (!seen?.can_dispute) return fail(c, 409, 'not_allowed');
    const [task] = await sql`
      WITH changed AS (
        UPDATE tasks SET status = 'needs_review', appealed = true, disputed_by = ${me.id}, disputed_at = now(),
          arbiter_note = NULL, arbiter_id = (
          SELECT m.id FROM members m
          WHERE m.household_id = tasks.household_id AND m.user_id IS NOT NULL AND NOT m.suspended
            AND (NOT ${c.get('flags').vacation} OR m.vacation_until IS NULL OR m.vacation_until<(now() AT TIME ZONE 'Asia/Jerusalem')::date)
            AND m.id <> ${me.id} AND m.id <> tasks.published_by AND m.id <> tasks.claimed_by AND m.id<>ALL(tasks.helpers)
          ORDER BY (SELECT count(*) FROM tasks a WHERE a.arbiter_id = m.id), random() LIMIT 1)
        WHERE id = ${id} AND household_id = ${me.household_id} AND status = 'completed' AND disputed_at IS NULL
        RETURNING id, arbiter_id, household_id, claimed_by, helpers
      ), recorded AS (
        INSERT INTO events (household_id, task_id, member_id, type, note)
        SELECT household_id, id, ${me.id}, 'appealed', ${note} FROM changed
      ) SELECT id, arbiter_id, claimed_by, helpers FROM changed`;
    if (!task) return fail(c, 409, 'not_allowed');
    const doers = [task.claimed_by, ...task.helpers];
    await experiments.notify(me.household_id,me.id,'appealed',{skip:doers,task:id}).catch(()=>{});
    await tell(me.household_id, me.id, 'disputed', doers, id);
    if (task.arbiter_id) await log(me.household_id, id, task.arbiter_id, 'arbiter_assigned');
    return c.json({ task: await oneTask(me.household_id, id) });
  });

  // Points are credited by this one statement, and task_id is UNIQUE in the ledger.
  // `alone` ({ vacation }) approves a chore waiting for review, only when nobody can review it.
  const credit = async (id, hid, note, reviewer = null, reviewNote = null, token = null, alone = null) => (await sql`
    WITH done AS (
      UPDATE tasks SET status = 'completed', verdict_note = ${note}, arbiter_note = ${reviewNote},
        verification_token = NULL, verification_deadline = NULL, verification_prior_status = NULL,
        verification_prior_photo_id = NULL, verification_prior_note = NULL
      WHERE id = ${id} AND household_id = ${hid} AND status = ${reviewer || alone ? 'needs_review' : 'pending_verification'}
        AND (${token}::uuid IS NULL OR verification_token = ${token}::uuid)
        AND (NOT ${Boolean(alone)}::boolean OR (disputed_by IS NULL AND NOT EXISTS (
          SELECT 1 FROM members m WHERE m.household_id = tasks.household_id AND m.user_id IS NOT NULL AND NOT m.suspended
            AND m.id <> tasks.claimed_by AND m.id <> ALL(tasks.helpers)
            AND (NOT ${Boolean(alone?.vacation)}::boolean OR m.vacation_until IS NULL
              OR m.vacation_until < (now() AT TIME ZONE 'Asia/Jerusalem')::date))))
        AND (${reviewer}::text IS NULL OR (claimed_by <> ${reviewer} AND ${reviewer} <> ALL(helpers) AND (arbiter_id IS NULL OR arbiter_id = ${reviewer})))
      RETURNING *),
    upcoming AS (
      INSERT INTO tasks(title,category,complexity,points,published_by,household_id,area,available_at,repeat_days,due_on,demand_bonus,prior_wait_days)
      SELECT title,category,complexity,coalesce(base_points,points),published_by,household_id,area,
        now()+repeat_days*interval '24 hours',repeat_days,
        CASE WHEN due_on IS NOT NULL THEN
          ((now()+repeat_days*interval '24 hours') AT TIME ZONE 'Asia/Jerusalem')::date
          + greatest(0,due_on-(available_at AT TIME ZONE 'Asia/Jerusalem')::date) END, (SELECT demand_bonus FROM offer_settings),
        CASE WHEN NOT demand_bonus OR claimed_at IS NULL THEN 0
             WHEN claimed_at-available_at < interval '24 hours' THEN greatest(0, prior_wait_days-7)
             ELSE least(56, prior_wait_days + least(7, floor(extract(epoch FROM (claimed_at-available_at))/86400)::int)) END
      FROM done WHERE repeat_days IS NOT NULL AND disputed_at IS NULL),
    shares AS (
      SELECT id, points, person, pos, cardinality(helpers)+1 AS n FROM done
      CROSS JOIN LATERAL unnest(array_prepend(claimed_by,helpers)) WITH ORDINALITY AS u(person,pos))
    INSERT INTO points_ledger (task_id, member_id, points)
      SELECT id, person, points/n + CASE WHEN pos<=points%n THEN 1 ELSE 0 END FROM shares RETURNING task_id`).length > 0;

  // A chore with no available reviewer (every other member is on vacation, has no account or helped
  // do it) would wait forever, so it is approved and the points are credited.
  const approveAlone = async (id, hid, claimant) => {
    const { vacation } = await experiments.features();
    if (!(await credit(id, hid, AUTO_NOTE, null, null, null, { vacation }))) return false;
    await log(hid, id, claimant, 'completed', AUTO_NOTE);
    return true;
  };
  // Covers chores that were already waiting when the other members went on vacation or left.
  const approveStuck = async (hid) => {
    const waiting = await sql`SELECT t.id, t.claimed_by FROM tasks t JOIN members m ON m.id = t.claimed_by
      WHERE t.household_id = ${hid} AND t.status = 'needs_review' AND t.disputed_by IS NULL AND m.left_at IS NULL`;
    for (const t of waiting) await approveAlone(t.id, hid, t.claimed_by);
  };

  api.post('/tasks/:id/submit', member, async (c) => {
    const id = taskId(c);
    const me = c.get('me');
    if (!id) return fail(c, 404, 'not_found');
    await recoverVerification(id, me.household_id, me.id);
    const token = randomUUID();
    const body = await c.req.json().catch(() => ({}));
    const photo = await loadPhoto(me.household_id, body.photoId);
    if (!photo || photo.uploaded_by !== me.id) return fail(c, 400, 'photo_required');
    const [used] = await sql`SELECT 1 FROM tasks WHERE before_photo_id = ${photo.id} OR after_photo_id = ${photo.id}
      OR verification_prior_photo_id = ${photo.id}`;
    if (used) return fail(c, 400, 'photo_used');
    if (await aiPaused(me)) return fail(c, 429, 'ai_paused');

    const tasks = await sql`
      WITH prior AS (
        SELECT id, status, after_photo_id, verdict_note FROM tasks
        WHERE id = ${id} AND household_id = ${me.household_id} AND claimed_by = ${me.id}
          AND status IN ('claimed', 'rejected') AND appealed = false FOR UPDATE
      )
      UPDATE tasks t SET status = 'pending_verification', after_photo_id = ${photo.id}, verdict_note = NULL,
          verification_token = ${token}, verification_deadline = now() + interval '5 minutes',
          verification_prior_status = prior.status, verification_prior_photo_id = prior.after_photo_id,
          verification_prior_note = prior.verdict_note
      FROM prior WHERE t.id = prior.id
      RETURNING t.id, t.title, t.published_by, t.before_photo_id, prior.status, prior.after_photo_id, prior.verdict_note`.catch((error) => {
        if (error.code === '23505' && error.constraint === 'tasks_after_photo_once') return null;
        throw error;
      });
    if (!tasks) return fail(c, 400, 'photo_used');
    const [task] = tasks;
    if (!task) return fail(c, 409, 'not_allowed');
    // A failed retry must not replace evidence or close a previous appeal window.
    const restore = () => sql`UPDATE tasks SET status = ${task.status}, after_photo_id = ${task.after_photo_id},
      verdict_note = ${task.verdict_note}, verification_token = NULL, verification_deadline = NULL,
      verification_prior_status = NULL, verification_prior_photo_id = NULL, verification_prior_note = NULL
      WHERE id = ${id} AND status = 'pending_verification' AND verification_token = ${token} RETURNING id`;

    let result;
    try {
      await log(me.household_id, id, me.id, 'submitted');
      const before = await loadPhoto(me.household_id, task.before_photo_id);
      const [reuse] = await sql`SELECT 1 FROM tasks t JOIN photos p ON p.id=t.after_photo_id
        WHERE t.household_id=${me.household_id} AND t.id<>${id} AND t.status='completed'
        AND p.household_id=${me.household_id} AND p.fingerprint=(SELECT fingerprint FROM photos WHERE id=${photo.id}) LIMIT 1`;
      result = (reuse && c.get('flags').duplicates) || !before
        ? {verdict:'uncertain',reason:reuse ? 'תמונה זהה כבר שימשה לביצוע אחר. נדרשת בדיקה.' : 'מטלה ללא תמונת לפני. נדרשת בדיקה.'}
        : await ops.track('verify',before,photo,task).catch(e=>{
            if(e.message==='budget')return {verdict:'uncertain',reason:'תקציב הבינה המלאכותית מוגבל. נדרשת בדיקה אנושית.'};
            throw e;
          });
      const [submission] = await sql`INSERT INTO submissions(task_id,member_id,photo_id,outcome,note)
        SELECT id, ${me.id}, ${photo.id}, ${result.verdict}, ${result.reason ?? null} FROM tasks
        WHERE id = ${id} AND status = 'pending_verification' AND verification_token = ${token}
        FOR UPDATE RETURNING id`;
      if (!submission) return fail(c, 409, 'not_allowed');
      if (result.unrelated) await sql`UPDATE photos SET analysis = ${JSON.stringify({ retake: true, unrelated: true, reason: result.reason })}::jsonb WHERE id = ${photo.id}`;
      await describePhoto(photo.id, body.photoAlt);
    } catch {
      await restore();
      return fail(c, 502, 'ai_unavailable');
    }

    const finish = async (status, afterPhoto) => (await sql`UPDATE tasks
      SET status = ${status}, after_photo_id = ${afterPhoto}, verdict_note = ${result.reason},
          verification_token = NULL, verification_deadline = NULL, verification_prior_status = NULL,
          verification_prior_photo_id = NULL, verification_prior_note = NULL
      WHERE id = ${id} AND status = 'pending_verification' AND verification_token = ${token} RETURNING id`).length > 0;

    let { verdict, reason } = result;
    if (verdict === 'approved') {
      if (!(await credit(id, me.household_id, reason, null, null, token))) return fail(c, 409, 'not_allowed');
      await log(me.household_id, id, me.id, 'completed', reason);
    } else if (verdict === 'retake') {
      const saved = task.status === 'rejected' ? (await restore()).length > 0 : await finish('claimed', null);
      if (!saved) return fail(c, 409, 'not_allowed');
      await log(me.household_id, id, me.id, 'retake', reason);
    } else if (verdict === 'rejected') {
      if (!(await finish('rejected', photo.id))) return fail(c, 409, 'not_allowed');
      await log(me.household_id, id, me.id, 'rejected', reason);
    } else {
      if (!(await finish('needs_review', photo.id))) return fail(c, 409, 'not_allowed');
      // With nobody to review it, the chore is approved right away.
      if (await approveAlone(id, me.household_id, me.id)) [verdict, reason] = ['approved', AUTO_NOTE];
      else await log(me.household_id, id, me.id, 'needs_review', reason);
    }
    // The lifetime total before and after this chore, for the ring on the success screen.
    let karma = null;
    if (verdict === 'approved') {
      const [earned] = await sql`SELECT m.opening_balance + coalesce(sum(l.points), 0)::int AS total,
          coalesce(sum(l.points) FILTER (WHERE l.task_id = ${id}), 0)::int AS gain
        FROM members m LEFT JOIN points_ledger l ON l.member_id = m.id WHERE m.id = ${me.id} GROUP BY m.id`;
      karma = { from: earned.total - earned.gain, to: earned.total, step: LEVEL_STEP, last: TITLES.length,
        titles: TITLES.slice(0, levelFor(earned.total).level) };
    }
    // A retake is not a finished chore yet, so the publisher hears only about the other outcomes.
    if (verdict !== 'retake') await tell(me.household_id, me.id, 'performed', [task.published_by], id);
    return c.json({ verdict, reason, karma, demo: result.demo ?? false, task: await oneTask(me.household_id, id) });
  });

  // ---- human review -----------------------------------------------------------------
  api.get('/review', member, async (c) => {
    const me = c.get('me');
    return c.json({ tasks: await tasksOf(me.household_id, { status: 'needs_review', notClaimedBy: me.id, reviewer: me.id }) });
  });

  // Rejected work of someone who left has nobody to fix it or appeal, so the chore returns to the board.
  const reopenIfGone = (id, hid) => sql`UPDATE tasks SET status = 'open', claimed_by = NULL, after_photo_id = NULL,
      verdict_note = NULL, appealed = false, arbiter_id = NULL, arbiter_note = NULL, helpers = '{}', sharing = false,
      points = coalesce(base_points, points), available_at = now(), claimed_at = NULL, votes = '{}'
    WHERE id = ${id} AND household_id = ${hid} AND status = 'rejected'
      AND EXISTS (SELECT 1 FROM members m WHERE m.id = tasks.claimed_by AND m.left_at IS NOT NULL)`;

  // The arbiter decides a dispute. A chore with no arbiter (the AI was unsure, or the home has no
  // third member) can be decided by any member except the person who did it.
  api.post('/tasks/:id/review', member, async (c) => {
    const id = taskId(c);
    const me = c.get('me');
    const body = await c.req.json().catch(() => ({}));
    const decision = body.decision;
    const note = clean(body.note, 200) || null;
    if (!id || !['approve', 'reject'].includes(decision)) return fail(c, 400, 'invalid');
    const [task] = await sql`SELECT claimed_by, status, arbiter_id, helpers, disputed_by FROM tasks WHERE id = ${id} AND household_id = ${me.household_id}`;
    if (!task) return fail(c, 404, 'not_found');
    if (task.status !== 'needs_review' || task.claimed_by === me.id || task.helpers.includes(me.id)) return fail(c, 409, 'not_allowed');
    if (task.arbiter_id && task.arbiter_id !== me.id) return fail(c, 403, 'not_arbiter');
    if (task.disputed_by) {
      // The points were credited at completion: approving keeps them, rejecting takes them back.
      if (task.disputed_by === me.id) return fail(c, 409, 'not_allowed');
      const approve = decision === 'approve';
      const [rows] = await sql.transaction([sql`
        WITH decided AS (
          UPDATE tasks SET status = ${approve ? 'completed' : 'rejected'}, disputed_by = NULL, arbiter_note = ${note},
            verdict_note = CASE WHEN ${approve}::boolean THEN verdict_note ELSE ${note ?? 'לא אושר בבדיקה אנושית'} END
          WHERE id = ${id} AND household_id = ${me.household_id} AND status = 'needs_review' AND disputed_by <> ${me.id}
            AND claimed_by <> ${me.id} AND ${me.id} <> ALL(helpers) AND (arbiter_id IS NULL OR arbiter_id = ${me.id})
          RETURNING id
        ), taken AS (
          DELETE FROM points_ledger WHERE NOT ${approve}::boolean AND task_id IN (SELECT id FROM decided)
        ) SELECT id FROM decided`, reopenIfGone(id, me.household_id)]);
      if (rows.length !== 1) return fail(c, 409, 'not_allowed');
      await log(me.household_id, id, me.id, approve ? 'review_approved' : 'review_rejected', approve ? note : null);
    } else if (decision === 'approve') {
      if (!(await credit(id, me.household_id, note ?? 'אושר בבדיקה אנושית', me.id, note))) return fail(c, 409, 'not_allowed');
      await log(me.household_id, id, me.id, 'review_approved', note);
      await log(me.household_id, id, task.claimed_by, 'completed');
    } else {
      const [rows] = await sql.transaction([sql`UPDATE tasks SET status = 'rejected', verdict_note = ${note ?? 'לא אושר בבדיקה אנושית'}, arbiter_note = ${note}
        WHERE id = ${id} AND status = 'needs_review' AND claimed_by <> ${me.id} AND ${me.id} <> ALL(helpers)
          AND ${me.id} <> ALL(helpers) AND (arbiter_id IS NULL OR arbiter_id = ${me.id}) RETURNING id`,
      reopenIfGone(id, me.household_id)]);
      if (rows.length !== 1) return fail(c, 409, 'not_allowed');
      await log(me.household_id, id, me.id, 'review_rejected');
    }
    return c.json({ task: await oneTask(me.household_id, id) });
  });

  api.post('/alerts/read', member, async c => {
    const me = c.get('me');
    const through = (await c.req.json().catch(() => ({}))).through;
    if (!Number.isSafeInteger(through)) return fail(c,400,'invalid');
    await sql`UPDATE members SET seen_event=greatest(seen_event,${through}) WHERE id=${me.id}
      AND EXISTS (SELECT 1 FROM events WHERE household_id=${me.household_id} AND id=${through})`;
    return c.json({ok:true});
  });

  ops.register(api);
  guide({ sql, api, member });

  app.route('/api', api);
  app.onError(async (err, c) => {
    await ops.incident(c,500);
    console.error(err);
    return c.json({ error: 'server_error' }, 500);
  });
  return app;
}
