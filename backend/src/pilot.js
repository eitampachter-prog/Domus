import * as push from 'web-push';
import { CATEGORIES, pointsFor } from './points.js';

export const flags = ['google','apple','magic','invites','templates','push','pwa','swaps','vacation','preferences','feedback','votes','sharing','recurrence','deadlines','alerts','duplicates','history'];
const catalog = [
  ['שטיפת כלים','cleaning','low'],['ניקוי המטבח','cleaning','medium'],['קניות לבית','shopping','medium'],
  ['תשלום חשבונות','bills','low'],['תיקון קטן בבית','maintenance','medium'],['הוצאת אשפה','other','low']
].map(([title,category,complexity])=>({title,category,complexity,points:pointsFor(category,complexity)}));

export function pilot({sql,api,app,member,log,sendPush=push.sendNotification}) {
  const {VAPID_PUBLIC_KEY:publicKey,VAPID_PRIVATE_KEY:privateKey,VAPID_SUBJECT:subject}=process.env;
  const ready=!!(publicKey && privateKey && subject);
  const features=async()=> {
    const [row]=await sql`SELECT switches FROM offer_settings`;
    return Object.fromEntries(flags.map(k=>[k,row.switches[k]??!['apple','magic','push'].includes(k)]));
  };
  app.get('/features',async c=>c.json(await features()));
  // Without `to`, the whole household except the actor hears a generic update. With `to`, only those
  // members hear about something that happened to them. `skip` leaves them out of the generic one.
  async function notify(hid,who,type,{to=null,skip=[],task=null}={}) {
    const allowed=to?['claimed','performed','disputed']:['published','appealed','needs_review','review_approved','review_rejected','swap_offer','swapped'];
    if (!ready || !allowed.includes(type)) return;
    const options=await features();
    if(!options.push)return;
    const subs=await sql`SELECT endpoint,keys FROM subscriptions s JOIN members m ON m.id=s.member_id
      WHERE household_id=${hid} AND m.id<>${who} AND NOT suspended
      AND (${to}::text[] IS NULL OR m.id=ANY(${to}::text[])) AND m.id<>ALL(${skip}::text[])
      AND (NOT ${options.vacation} OR vacation_until IS NULL OR vacation_until<(now() AT TIME ZONE 'Asia/Jerusalem')::date)`;
    await Promise.allSettled(subs.map(async sub=>{
      try { await sendPush(sub,JSON.stringify({type:to?type:'update',task}),{TTL:3600,timeout:4000,vapidDetails:{subject,publicKey,privateKey}}); }
      catch(e){ if([404,410].includes(e.statusCode))await sql`DELETE FROM subscriptions WHERE endpoint=${sub.endpoint}`; }
    }));
  }

  api.get('/pilot',member,async c=>{
    const me=c.get('me'), options=await features();
    const [person]=await sql`SELECT preferences,vacation_until::text FROM members WHERE id=${me.id}`;
    const swaps=await sql`SELECT s.id,a.title AS offered,b.title AS wanted,m.name,s.recipient=${me.id} AS incoming
      FROM swaps s JOIN tasks a ON a.id=s.offered JOIN tasks b ON b.id=s.wanted
      JOIN members m ON m.id=CASE WHEN recipient=${me.id} THEN sender ELSE recipient END
      WHERE sender=${me.id} OR recipient=${me.id}`;
    return c.json({options,...person,swaps,catalog:options.templates?catalog:[],publicKey:ready&&options.push?publicKey:null});
  });

  api.post('/pilot/:feature',member,async c=>{
    const key=c.req.param('feature'), me=c.get('me'), options=await features();
    const body=(await c.req.json().catch(()=>null))??{};
    const bad=()=>c.json({error:'invalid'},400);
    if(!flags.includes(key)||(!options[key]&&!(key==='push'&&body.remove)))return c.json({error:'disabled'},403);
    if(key==='preferences'){
      const prefs=Object.fromEntries(CATEGORIES.map(k=>[k,[-1,1].includes(body[k])?body[k]:0]));
      await sql`UPDATE members SET preferences=${JSON.stringify(prefs)}::jsonb WHERE id=${me.id}`;
    } else if(key==='vacation'){
      const date=body.until||null;
      if(date && (typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))return bad();
      await sql`UPDATE members SET vacation_until=${date} WHERE id=${me.id}`;
    } else if(key==='feedback'){
      if(!['bug','idea'].includes(body.kind)||typeof body.message!=='string'||!body.message.trim()||body.message.length>800)return bad();
      await sql`INSERT INTO feedback(kind,message) VALUES(${body.kind},${body.message.trim()})`;
    } else if(key==='templates'){
      const t=Number.isInteger(body.index)&&catalog[body.index];
      if(!t)return bad();
      const [task]=await sql`INSERT INTO tasks(title,category,complexity,points,published_by,household_id,demand_bonus)
        SELECT ${t.title},${t.category},${t.complexity},${t.points},${me.id},${me.household_id},demand_bonus
        FROM offer_settings WHERE NOT EXISTS (SELECT 1 FROM tasks WHERE household_id=${me.household_id}
          AND title=${t.title} AND status NOT IN ('cancelled','completed')) RETURNING id`;
      if(!task)return c.json({error:'duplicate'},409);
      await log(me.household_id,task.id,me.id,'published');
      return c.json({id:task.id});
    } else if(key==='swaps'){
      const id=body.id;
      if(body.action==='offer'&&Number.isInteger(body.offered)&&Number.isInteger(body.wanted)){
        const [row]=await sql`INSERT INTO swaps(offered,wanted,sender,recipient)
          SELECT a.id,b.id,a.claimed_by,b.claimed_by FROM tasks a JOIN tasks b ON a.household_id=b.household_id
          JOIN members m ON m.id=b.claimed_by WHERE a.id=${body.offered} AND b.id=${body.wanted}
          AND a.household_id=${me.household_id} AND a.claimed_by=${me.id} AND b.claimed_by<>${me.id}
          AND a.status='claimed' AND b.status='claimed' AND NOT a.sharing AND NOT b.sharing
          AND cardinality(a.helpers)+cardinality(b.helpers)=0 AND NOT m.suspended
          AND (NOT ${options.vacation} OR m.vacation_until IS NULL OR m.vacation_until<(now() AT TIME ZONE 'Asia/Jerusalem')::date)
          AND a.published_by<>b.claimed_by AND b.published_by<>a.claimed_by
          ON CONFLICT DO NOTHING RETURNING id`;
        if(!row)return bad();
        await log(me.household_id,body.wanted,me.id,'swap_offer');
        return c.json(row);
      } else if(Number.isInteger(id)&&body.action==='accept'){
        const [row]=await sql`SELECT exchange_tasks(${id},${me.id},${me.household_id}) AS ok`;
        if(!row.ok)return bad();
        await notify(me.household_id,me.id,'swapped').catch(()=>{});
      } else if(Number.isInteger(id)&&body.action==='cancel'){
        const rows=await sql`DELETE FROM swaps WHERE id=${id} AND ${me.id} IN(sender,recipient) RETURNING id`;
        if(!rows.length)return bad();
      } else return bad();
    } else if(key==='push'){
      const {endpoint,keys}=body;
      if(typeof endpoint!=='string'||endpoint.length>1500)return bad();
      if(body.remove)await sql`DELETE FROM subscriptions WHERE member_id=${me.id} AND endpoint=${endpoint}`;
      else {
        if(!ready||typeof keys?.p256dh!=='string'||typeof keys?.auth!=='string'||!/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com)\//.test(endpoint)
          || !/^[A-Za-z0-9_-]{87}$/.test(keys?.p256dh??'')||!/^[A-Za-z0-9_-]{22}$/.test(keys?.auth??''))return bad();
        await sql`INSERT INTO subscriptions(endpoint,member_id,keys) VALUES(${endpoint},${me.id},${JSON.stringify({p256dh:keys.p256dh,auth:keys.auth})}::jsonb)
          ON CONFLICT(endpoint) DO UPDATE SET member_id=excluded.member_id,keys=excluded.keys`;
      }
    } else return bad();
    return c.json({ok:true});
  });
  return {features,notify};
}
