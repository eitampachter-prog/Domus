import { flags } from './pilot.js';
// Only coarse error categories and numeric usage leave the request context.
export function operations({ sql, ai = {}, platformAdmins, env = process.env }) {
  const rate = key => /^\d+(\.\d+)?$/.test(env[key] ?? '') ? Number(env[key]) : null;
  const input = rate('DOMUS_INPUT_USD_PER_MILLION');
  const output = rate('DOMUS_OUTPUT_USD_PER_MILLION');
  const priced = input !== null && output !== null && ai.model && env.DOMUS_PRICE_MODEL === ai.model;

  async function budget(){
    const [row]=await sql`SELECT budget_usd AS cap,coalesce(sum(usd),0) AS spent,
      count(a.id) FILTER(WHERE usd IS NULL AND success)::int AS unknown
      FROM offer_settings LEFT JOIN ai_calls a ON a.created_at>=
      (date_trunc('month',now() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem')
      GROUP BY budget_usd`;
    return {...row,blocked:row.cap!=null&&(!priced||row.unknown>0||Number(row.spent)>=Number(row.cap))};
  }

  async function track(operation, ...args) {
    if (ai.demo) return ai[operation](...args);
    if((await budget()).blocked)throw Error('budget');
    const start = Date.now();
    let success = false, usage;
    try {
      const result = await ai[operation](...args, value => { usage = value; });
      success = true;
      return result;
    } finally {
      const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
      const i = count(usage?.prompt_tokens), o = count(usage?.completion_tokens);
      const cost = priced && i !== null && o !== null ? (input*i + output*o)/1e6 : null;
      try {
        await sql`INSERT INTO ai_calls(operation,model,success,elapsed_ms,input_tokens,output_tokens,usd)
          VALUES (${operation},${ai.model ?? 'unknown'},${success},${Date.now()-start},${i},${o},${cost})`;
      } catch { console.warn('AI metrics unavailable'); }
    }
  }

  async function incident(c, code) {
    const path = c.req.path;
    const area = path.endsWith('/submit') ? 'submit' : path.endsWith('/analyze') ? 'analyze'
      : path.startsWith('/api/admin') ? 'admin' : 'api';
    try {
      await sql`INSERT INTO incidents(area,code) VALUES (${area},${code})
        ON CONFLICT (area,code) WHERE resolved_at IS NULL DO UPDATE
        SET occurrences=incidents.occurrences+1,last_seen=now()`;
    } catch { console.warn('Incident log unavailable'); }
  }

  function register(api) {
    api.use('/admin/*', async (c,next) => {
      if (!platformAdmins.has(c.get('userId'))) return c.json({error:'forbidden'},403);
      c.header('Cache-Control','private, no-store');
      await next();
    });

    api.post('/admin/:action', async c => {
      const actor = c.get('userId');
      const {enabled,id,amount} = (await c.req.json().catch(() => null)) ?? {};
      const action = c.req.param('action');
      let rows;
      if(action==='switch' && flags.includes(id) && typeof enabled==='boolean'){
        rows=await sql`WITH x AS (UPDATE offer_settings SET switches=switches||jsonb_build_object(${id}::text,${enabled}::boolean) RETURNING singleton)
          INSERT INTO admin_log(actor,action,target) SELECT ${actor},'switch',${id+' '+enabled} FROM x RETURNING id`;
      } else if(action==='budget' && (amount===null|| (typeof amount==='number'&&amount>=0&&amount<=999999&&Number(amount.toFixed(2))===amount))){
        rows=await sql`WITH x AS (UPDATE offer_settings SET budget_usd=${amount} RETURNING singleton)
          INSERT INTO admin_log(actor,action,target) SELECT ${actor},'budget',${String(amount??'off')} FROM x RETURNING id`;
      } else if(action==='close' && Number.isInteger(id)){
        rows=await sql`WITH x AS (UPDATE feedback SET closed=true WHERE id=${id} AND NOT closed RETURNING id)
          INSERT INTO admin_log(actor,action,target) SELECT ${actor},'close',id::text FROM x RETURNING id`;
      } else if (action === 'demand' && typeof enabled === 'boolean') {
        rows = await sql`WITH changed AS (
          UPDATE offer_settings SET demand_bonus=${enabled},changed_by=${actor},changed_at=now() WHERE singleton RETURNING singleton)
          INSERT INTO admin_log(actor,action,target) SELECT ${actor},'demand',${String(enabled)} FROM changed RETURNING id`;
      } else if (action === 'resolve' && Number.isSafeInteger(id) && id>0 && id<=2147483647) {
        rows = await sql`WITH changed AS (
          UPDATE incidents SET resolved_at=now() WHERE id=${id} AND resolved_at IS NULL RETURNING id)
          INSERT INTO admin_log(actor,action,target) SELECT ${actor},'resolve',id::text FROM changed RETURNING id`;
      } else if (['suspend','restore'].includes(action) && typeof id==='string' && id.length<=128) {
        const [target] = await sql`SELECT user_id FROM members WHERE id=${id}`;
        if (!target?.user_id || platformAdmins.has(target.user_id)) return c.json({error:'protected'},403);
        const suspended = action==='suspend';
        rows = await sql`WITH changed AS (
          UPDATE members SET suspended=${suspended} WHERE id=${id} AND user_id=${target.user_id}
          AND suspended<>${suspended} RETURNING id)
          INSERT INTO admin_log(actor,action,target) SELECT ${actor},${action},id FROM changed RETURNING id`;
      } else if (action === 'login-removed' && typeof id==='string' && id.length<=128) {
        // The log keeps no user id: the person asked to be deleted.
        rows = await sql`WITH changed AS (DELETE FROM account_deletions WHERE uid=${id} RETURNING uid)
          INSERT INTO admin_log(actor,action,target) SELECT ${actor},'login-removed','login' FROM changed RETURNING id`;
      } else return c.json({error:'invalid'},400);
      return rows.length ? c.json({ok:true}) : c.json({error:'stale'},409);
    });

    api.get('/admin', async c => {
      const days = Number(c.req.query('days') ?? 30);
      if (![7,30,60].includes(days)) return c.json({error:'invalid'},400);
      const since = new Date(Date.now()-days*86400000).toISOString();
      const [[stats], calls, issues, people, audit, activity] = await Promise.all([
        sql`SELECT (SELECT demand_bonus FROM offer_settings) AS demand_bonus,
          (SELECT count(*)::int FROM households) AS homes,
          (SELECT count(*)::int FROM members WHERE user_id IS NOT NULL) AS users,
          count(*) FILTER (WHERE status='needs_review')::int AS pending,
          count(*) FILTER (WHERE status='needs_review' AND appealed)::int AS appeals,
          count(*) FILTER (WHERE status='pending_verification')::int AS verifying,
          count(*) FILTER (WHERE status='completed')::int AS completed FROM tasks`,
        sql`SELECT model,operation,count(*)::int AS calls,count(*) FILTER(WHERE NOT success)::int AS errors,
          round(avg(elapsed_ms))::int AS ms, sum(input_tokens) AS inputs,sum(output_tokens) AS outputs,
          count(usd)::int AS priced,sum(usd) AS cost FROM ai_calls WHERE created_at>=${since}
          GROUP BY model,operation ORDER BY model,operation`,
        sql`SELECT * FROM incidents WHERE resolved_at IS NULL OR resolved_at>=${since}
          ORDER BY resolved_at IS NOT NULL,last_seen DESC LIMIT 100`,
        sql`SELECT m.id,m.name,m.is_admin,m.user_id,m.suspended,h.name AS home,m.created_at
          FROM members m JOIN households h ON h.id=m.household_id WHERE m.user_id IS NOT NULL ORDER BY m.name,m.id`,
        sql`SELECT l.action,l.target,l.created_at,coalesce(m.name,'מפתח') AS actor,
          CASE WHEN l.action IN ('suspend','restore') THEN t.name END AS person
          FROM admin_log l LEFT JOIN members m ON m.user_id=l.actor LEFT JOIN members t ON t.id=l.target
          ORDER BY l.id DESC LIMIT 50`,
        sql`SELECT (created_at AT TIME ZONE 'Asia/Jerusalem')::date::text AS day,
          count(*) FILTER(WHERE type='published')::int AS published,
          count(*) FILTER(WHERE type IN ('completed','review_approved'))::int AS done,
          count(*) FILTER(WHERE type='appealed')::int AS appeals
          FROM events WHERE created_at>=${since} GROUP BY 1 ORDER BY 1 DESC`
      ]);
      const [limit,[config],reports,[funnel],[appeals],deletions]=await Promise.all([
        budget(),sql`SELECT switches FROM offer_settings`,
        sql`SELECT * FROM feedback ORDER BY closed,id DESC LIMIT 100`,
        sql`SELECT count(*)::int AS seen,count(m.id)::int AS joined,
          count(*) FILTER(WHERE EXISTS(SELECT 1 FROM points_ledger l WHERE l.member_id=m.id))::int AS finished,
          count(*) FILTER(WHERE v.last_seen<now()-interval '14 days')::int AS inactive FROM visitors v LEFT JOIN members m ON m.user_id=v.uid`,
        sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE e.type='review_approved')::int AS reversed
          FROM events e WHERE e.type IN ('review_approved','review_rejected') AND e.created_at>=${since}
          AND (SELECT type FROM events z WHERE z.task_id=e.task_id AND z.id<e.id
            AND z.type IN ('appealed','submitted','released','review_approved','review_rejected') ORDER BY z.id DESC LIMIT 1)='appealed'`,
        sql`SELECT uid,requested_at FROM account_deletions ORDER BY requested_at`
      ]);
      return c.json({...stats,limit,switches:config.switches,reports,deletions,funnel,appealsReview:appeals,days,calls,issues,audit,activity,model:ai.demo?'demo':ai.model,priced:!!priced,
        people:people.map(({user_id,...person})=>({...person,developer:platformAdmins.has(user_id)}))});
    });
  }
  return {register,track,incident};
}
