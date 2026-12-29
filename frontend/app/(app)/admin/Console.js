'use client';

import { useState } from 'react';

const tabs = ['סקירה','משתמשים','שימוש בבינה מלאכותית','תקלות','הגדרות ויומן'];
const features={google:'Google',apple:'Apple',magic:'קישור במייל',invites:'הזמנות בוואטסאפ',templates:'תבניות',push:'התראות לטלפון',pwa:'התקנה',swaps:'החלפות',vacation:'חופשה',preferences:'המלצות',feedback:'משוב',votes:'הצבעות',sharing:'הצטרפות לביצוע',recurrence:'יצירת חזרות',deadlines:'תאריכי יעד',alerts:'התראות בבית',duplicates:'התראת כפילויות',history:'היסטוריית הגשות'};
const names = {switch:'מתג',budget:'תקציב',close:'סגירת פנייה',suspend:'השהיית גישה',restore:'שחזור גישה',demand:'תוספת ביקוש',resolve:'סגירת תקלה','login-removed':'מחיקת התחברות'};
const areas = {submit:'אימות ביצוע',analyze:'ניתוח תמונה',admin:'ניהול',api:'שרת האפליקציה'};
const when = date => new Date(date).toLocaleString('he-IL',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short'});
const num = value => value == null ? '—' : Number(value).toLocaleString('he-IL');
const money = n => n == null ? 'ללא אומדן' : '$'+Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:6});
const sum = (rows,key) => rows.reduce((n,row)=>n+Number(row[key]??0),0);
function Tiles({items}) {
  return <div className="opTiles">{items.map(([label,value])=><div key={label}><small>{label}</small><strong dir="auto">{value}</strong></div>)}</div>;
}

export default function Console({initial,request,demo=false}) {
  const [data,setData] = useState(initial);
  const [tab,open] = useState(0);
  const [query,search] = useState('');
  const [filter,select] = useState('all');
  const [message,notify] = useState('');
  const [busy,wait] = useState(false);
  const [limit,show] = useState(20);
  async function update(days,change,prompt) {
    if (busy || (prompt && !window.confirm(prompt))) return;
    wait(true);
    notify('');
    try {
      const next = await request(days,change);
      if (!next) throw Error();
      setData(next);
      notify(change ? (demo?'השינוי הודגם מקומית בלבד':'השינוי נשמר ביומן הניהול') : 'הנתונים עודכנו');
    } catch { notify('לא ניתן לאמת את העדכון. יש לרענן לפני ניסיון נוסף.'); }
    finally { wait(false); }
  }
  const {days,activity,calls,people,issues,demand_bonus:bonus} = data;
  const visible = people.filter(p=>[p.name,p.home,p.id].join(' ').toLowerCase().includes(query.trim().toLowerCase())
    && (filter==='all'|| (filter==='blocked'?p.suspended:filter==='dev'?p.developer:!p.suspended)));
  const csv=['תאריך,פרסומים,השלמות,ערעורים',...activity.map(d=>[d.day,d.published,d.done,d.appeals].join(','))].join('\r\n');
  const cap=data.limit;
  const count=sum(calls,'calls'), priced=sum(calls,'priced');
  const cost=priced?money(sum(calls,'cost')):'ללא אומדן';
  const unresolved=issues.filter(i=>!i.resolved_at).length;
  const peak=Math.max(1,...activity.map(d=>Math.max(d.done,d.published)));
  const toggle = p=>update(days,{action:p.suspended?'restore':'suspend',id:p.id},
    (p.suspended?'להחזיר גישה לאפליקציה עבור ':'להשהות גישה לאפליקציה עבור ')+p.name+' · '+p.home+'? הנקודות והמטלות יישמרו.');
  return <div className="ops" dir="rtl" aria-busy={busy}>
    {demo && <div className="opDemo">הדמיה בלבד · כל הנתונים בדויים · רענון מאפס שינויים</div>}
    <div className="opLine"><h1>ניהול Domus</h1><button aria-disabled={busy} onClick={()=>update(days)}>↻ רענון</button></div>
    <nav aria-label="מסכי ניהול">{tabs.map((t,i)=><button key={t} aria-pressed={tab===i}
      onClick={()=>{open(i);notify('');}}>{t}{i===3&&unresolved?' · '+unresolved:''}</button>)}</nav>
    <div className="opLine"><label>טווח פעילות <select value={days} aria-disabled={busy} onChange={e=>update(+e.target.value)}>
      {[7,30,60].map(n=><option key={n} value={n}>{n} ימים</option>)}</select></label>
      <small role="status">{busy?'מעדכנים…':message}</small></div>
    {cap?.cap!=null&&(cap.blocked||+cap.spent>=+cap.cap*.8)&&<p className="warn" role="alert">{cap.blocked?'קריאות לבינה המלאכותית נעצרו עקב מגבלה או תמחור חסר':'נוצלו לפחות 80% מתקציב הבינה המלאכותית'}</p>}
    {tab===0 && <>
      <section className="opHero"><small>מטלות שהושלמו ב־{days} הימים האחרונים</small>
        <strong>{num(sum(activity,'done'))}</strong>
        <div>{num(sum(activity,'published'))} פרסומים ידניים · {num(sum(activity,'appeals'))} ערעורים</div>
      </section>
      <Tiles items={[['משתמשים כיום',data.users],['בתים כיום',data.homes],['ממתינות לבדיקה',data.pending],['מתוכן ערעורים',data.appeals],['באימות כעת',data.verifying],['הושלמו מאז ההקמה',data.completed]]}/>
      <div className="opLine"><button onClick={()=>open(3)}>תקלות פתוחות · {unresolved}</button><button onClick={()=>open(2)}>אומדן עלות בינה מלאכותית · {cost}</button></div>
      {data.funnel&&<section><h2>מהכניסה הראשונה להשלמה</h2>
        <p>מאז תחילת המדידה · {data.funnel.seen} חשבונות שנכנסו, {data.funnel.joined} הצטרפו לבית ו־{data.funnel.finished} קיבלו ניקוד.</p>
        <p>{data.funnel.inactive} חשבונות ללא פעילות ב־14 הימים האחרונים. זהו סימן אפשרי לנטישה.</p></section>}
      <section><h2>פעילות לפי יום</h2><p>בכל יום שני פסים: העליון (כחול) הוא פרסומים והתחתון (ירוק) הוא השלמות. המספרים כתובים ליד הפסים.</p>
        {!activity.length && <p>אין פעילות בטווח הנבחר</p>}
        <a download="domus-activity.csv" href={'data:text/csv;charset=utf-8,%EF%BB%BF'+encodeURIComponent(csv)}>ייצוא נתונים יומיים מצרפיים ל־Excel</a>
        <div className="opScroll">{activity.map(d=><div key={d.day} className="opBar">
          <time>{d.day.slice(5).split('-').reverse().join('/')}</time><div>
            <i style={{width:d.published/peak*100+'%'}}/><i style={{width:d.done/peak*100+'%'}}/></div>
          <small>{d.published} פורסמו · {d.done} הושלמו</small>
        </div>)}</div></section>
    </>}
    {tab===1 && data.deletions?.length>0 && <section><h2>חשבונות שממתינים למחיקה · {data.deletions.length}</h2>
      <p>המידע באפליקציה כבר נמחק. נשאר למחוק את השם והמייל ממערכת ההתחברות: מחפשים את המזהה ב־Neon Auth, מוחקים שם את המשתמש, ורק אז מסמנים כאן.</p>
      {data.deletions.map(d=><article key={d.uid}><strong><bdi>{d.uid}</bdi></strong> <small>התבקש {when(d.requested_at)}</small>
        <button aria-disabled={busy} onClick={()=>update(days,{action:'login-removed',id:d.uid},'המשתמש כבר נמחק ב־Neon Auth? אחרי הסימון המזהה יוסר מהרשימה.')} aria-label={'נמחק ב־Neon Auth: '+d.uid}>נמחק ב־Neon Auth</button></article>)}</section>}
    {tab===1 && <section><h2>חברי הבתים · {visible.length}</h2>
      <input type="search" aria-label="חיפוש משתמש" placeholder="שם, בית או מזהה חבר" value={query} onChange={e=>{search(e.target.value);show(20);}} />
      <select aria-label="סינון משתמשים" value={filter} onChange={e=>select(e.target.value)}>
        <option value="all">כולם</option><option value="active">עם גישה</option><option value="blocked">מושהים</option><option value="dev">מפתחים</option></select>
      {visible.slice(0,limit).map(p=><article key={p.id}><div className="opLine"><strong>{p.name} · {p.home}</strong>
        <span className={p.suspended?'warn':'chip'}>{p.developer?'מפתח':p.suspended?'גישה מושהית':p.is_admin?'מנהל בית':'דייר'}</span></div>
        <small>הצטרפות {when(p.created_at)} · מזהה <bdi>{p.id.slice(-8)}</bdi></small>
        {!p.developer&&<button aria-disabled={busy} onClick={()=>toggle(p)} aria-label={(p.suspended?'שחזור גישה':'השהיית גישה')+': '+p.name+' · '+p.home}>{p.suspended?'שחזור גישה':'השהיית גישה'}</button>}</article>)}
      {visible.length>limit&&<button onClick={()=>show(limit+20)}>הצגת עוד משתמשים</button>}
      {!visible.length&&<p>לא נמצאו משתמשים מתאימים</p>}</section>}
    {tab===2 && <><Tiles items={[['קריאות לספק',count],['קריאות שנכשלו',sum(calls,'errors')],['עלות משוערת',cost],['קריאות עם תמחור',priced+' / '+count]]}/>
      {cap&&<section><h2>תקציב חודשי בדולרים</h2>
        <p>נרשמו {money(cap.spent)} מתוך {cap.cap==null?'תקציב ללא הגבלה':money(cap.cap)}. האומדן מתאפס בתחילת חודש בישראל. {cap.unknown} הצלחות ללא תמחור.</p>
        <p>מגבלה פעילה עוצרת בקשות חדשות בהגעה לסף או בחוסר תמחור. קריאות שכבר יצאו עשויות לחרוג. אפס עוצר שימוש, שדה ריק מסיר מגבלה.</p>
        <form onSubmit={e=>{e.preventDefault();const v=new FormData(e.currentTarget).get('amount');update(days,{action:'budget',amount:v===''?null:+v},'לשנות את מגבלת הבינה המלאכותית לכל הבתים?');}}>
          <input aria-label="תקציב בדולרים" key={cap.cap} type="number" min="0" max="999999" step="0.01" name="amount" defaultValue={cap.cap??''}/>
          <button aria-disabled={busy}>עדכון תקציב</button></form>
        <h2>הכרעות בערעורים</h2><p>{data.appealsReview.reversed} מתוך {data.appealsReview.total} ערעורים שהוכרעו התקבלו. הנתון מתייחס רק למקרים שעליהם הוגש ערעור.</p></section>}
      <section><h2>טוקנים ועלויות</h2><p>מודל מוגדר · <bdi>{data.model||'לא ידוע'}</bdi></p>
        <p>אומדן בדולרים לפי תעריף השרת בזמן הקריאה, לפני הנחות ומכסות חינם. סימולציות ובדיקות ידניות אינן נספרות.</p>
        {(!data.priced||priced<count)&&<p className="warn">חסר תעריף תואם או נתוני טוקנים. קריאות ללא אומדן הושמטו מהסכום.</p>}
        {!count&&<p>אין קריאות לספק בטווח הזה</p>}
        {calls.map(c=><article key={c.model+c.operation}><div className="opLine"><strong>{c.operation==='analyze'?'ניתוח תמונה':'אימות ביצוע'}</strong><bdi>{money(c.cost)}</bdi></div>
          <small dir="ltr">{c.model}</small><p>{c.calls} קריאות · {c.errors} כשלים · {num(c.ms)} מ״ש בממוצע</p>
          <p>טוקנים מדווחים · {num(c.inputs)} קלט · {num(c.outputs)} פלט</p></article>)}</section></>}
    {tab===3 && data.reports&&<section><h2>משוב מדיירים</h2>
      {!data.reports.length&&<p>אין פניות</p>}
      {data.reports.map(x=><article key={x.id}><strong>#{x.id} · {x.kind==='bug'?'תקלה':'רעיון'} · {when(x.created_at)}</strong>
        <p>{x.message}</p>{x.closed?'טופל':<button aria-disabled={busy} onClick={()=>update(days,{action:'close',id:x.id},'לסגור את הפנייה?')} aria-label={'סגירת פנייה #'+x.id}>סגירת פנייה</button>}</article>)}</section>}
    {tab===3 && <section><h2>תקלות שרת פתוחות ושטופלו</h2><p>שגיאות חוזרות מקובצות. סגירה מסמנת טיפול ביומן בלבד. כשל נוסף יפתח אירוע חדש.</p>
      {!issues.length&&<p>אין תקלות להצגה</p>}
      {issues.map(i=><article key={i.id}><div className="opLine"><strong>#{i.id} · {areas[i.area]} · {i.code}</strong>
        <span className={i.resolved_at?'chip':'warn'}>{i.resolved_at?'טופלה':'פתוחה'}</span></div>
        <p>{i.occurrences} מופעים · אחרון {when(i.last_seen)}</p>
        {i.resolved_at?<small>נסגרה {when(i.resolved_at)}</small>:<button aria-disabled={busy} onClick={()=>update(days,{action:'resolve',id:i.id},'לסמן את התקלה כטופלה?')} aria-label={'סימון כטופלה: תקלה #'+i.id}>סימון כטופלה</button>}</article>)}</section>}
    {tab===4 && <><section><h2>תוספת ביקוש · {bonus?'פעילה':'כבויה'}</h2>
      <p>השינוי חל על מטלות חדשות בכל הבתים, כולל חזרות עתידיות. מטלות קיימות יישארו לפי הכללים הקודמים.</p>
      <button aria-disabled={busy} onClick={()=>update(days,{action:'demand',enabled:!bonus},'לשנות את הגדרת הביקוש לכל הבתים?')}>{bonus?'כיבוי התוספת':'הפעלת התוספת'}</button></section>
      {data.switches&&<section><h2>אפשרויות ניסוי לכל הבתים</h2>
        <p>כניסה דרך ספקים והתראות דורשות הגדרה חיצונית. מתגי כניסה משנים את תצוגת הכפתורים בלבד.</p>
        {Object.entries(features).map(([id,label])=>{
          const enabled=data.switches[id]??!['google','apple','magic','push'].includes(id);
          return <div className="opLine" key={id}><strong id={'switch-'+id}>{label}</strong>
            <button id={'set-'+id} aria-labelledby={'switch-'+id+' set-'+id} aria-disabled={busy} onClick={()=>update(days,{action:'switch',id,enabled:!enabled},'לשנות את ההגדרה לכל הבתים?')}>{enabled?'פעיל · כיבוי':'כבוי · הפעלה'}</button></div>;
        })}</section>}
      <section><h2>יומן ניהול · 50 פעולות אחרונות</h2>
        {!data.audit.length&&<p>אין פעולות ניהול</p>}
        {data.audit.map((a,i)=><article key={i}><strong>{names[a.action]} · {a.person||(a.action==='login-removed'?'חשבון שנמחק':a.action==='demand'?(a.target==='true'?'הפעלה':'כיבוי'):a.target)}</strong>
          <small>{a.actor} · {when(a.created_at)}</small></article>)}</section></>}
  </div>;
}
