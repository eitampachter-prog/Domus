'use client';
import {useState,useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {pilotAction} from './actions.js';
import {CATEGORIES} from '../lib/labels.js';

export default function Pilot({data,code,templates=false,board=false,tasks=[],me}){
  const router=useRouter();
  const [busy,setBusy]=useState(false),[msg,set]=useState(''),[link,url]=useState('');
  const [installation,promptInstall]=useState(null);
  useEffect(()=>{
    if(code)url(location.origin+'/invite/'+code);
    if(!data.options.pwa||!('serviceWorker' in navigator))return;
    const handle=e=>{e.preventDefault();promptInstall(e);};
    window.addEventListener('beforeinstallprompt',handle);
    navigator.serviceWorker.register('/sw.js').catch(()=>{});
    return ()=>window.removeEventListener('beforeinstallprompt',handle);
  },[code,data.options.pwa]);
  const o=data.options;
  async function send(key,body){
    if(busy)return;
    setBusy(true);set('');
    try{
      const r=await pilotAction(key,body);
      if(!r.ok){set(r.error==='duplicate'?'כבר קיימת מטלה כזו בבית':'הפעולה לא בוצעה. בדקו שהאפשרות עדיין זמינה.');return false;}
      if(key==='templates')router.push('/tasks/'+r.id);
      else {set(key==='feedback'?'תודה, הפנייה התקבלה':'הפעולה בוצעה');router.refresh();}
      return true;
    }catch{set('שגיאת חיבור. נסו שוב.');return false;}
    finally{setBusy(false);}
  }
  async function push(remove){
    try{
      if(!('serviceWorker' in navigator)||!('PushManager' in window))throw Error();
      if(!remove&&await Notification.requestPermission()!=='granted')throw Error();
      await navigator.serviceWorker.register('/sw.js');
      const reg=await navigator.serviceWorker.ready;
      const sub=await reg.pushManager.getSubscription()||(!remove&&await reg.pushManager.subscribe({
        userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(data.publicKey.replace(/-/g,'+').replace(/_/g,'/')),ch=>ch.charCodeAt(0))
      }));
      if(!sub){set('אין מינוי במכשיר הזה');return;}
      if(remove){await sub.unsubscribe();await send('push',{endpoint:sub.endpoint,remove:true});}
      else if(!await send('push',sub.toJSON()))await sub.unsubscribe();
    }catch{set('בדקו הרשאות ותמיכה בהתראות. באייפון פתחו ממסך הבית.');}
  }
  const status=<p role="status">{busy?'שומר…':msg}</p>;
  if(templates)return o.templates?<details className="box"><summary>פרסום מהיר מתבנית</summary>
    <p>בלי ניתוח AI. לאחר הגשת תמונת התוצאה, דייר אחר יאשר את הביצוע.</p>
    {data.catalog.map((t,index)=><p key={t.title}><button disabled={busy} className="secondary" onClick={()=>send('templates',{index})}>פרסום {t.title} · {t.points} נק׳</button></p>)}{status}</details>:null;
  if(board){
    if(!o.swaps)return null;
    const solo=tasks.filter(t=>t.status==='claimed'&&!t.sharing&&!t.helpers.length);
    const mine=solo.filter(t=>t.claimed_by===me);
    const pairs=mine.flatMap(a=>solo.filter(b=>b.claimed_by!==me&&b.published_by!==me&&a.published_by!==b.claimed_by).map(b=>[a,b]));
    return <details className="box"><summary>החלפת מטלות · {data.swaps.length} הצעות</summary>
      <p>החלפה דורשת הסכמה ומעבירה אחריות בלבד. הניקוד נשאר צמוד למטלה.</p>
      {data.swaps.map(s=><section key={s.id}><p>{s.incoming?s.name+' מציע/ה':'הצעה אל '+s.name} · {s.offered} תמורת {s.wanted}</p>
        {s.incoming&&<button disabled={busy} onClick={()=>send('swaps',{action:'accept',id:s.id})}>אישור החלפה</button>}
        <button disabled={busy} className="secondary" onClick={()=>send('swaps',{action:'cancel',id:s.id})}>{s.incoming?'דחייה':'ביטול'}</button></section>)}
      {pairs.length?<form onSubmit={e=>{e.preventDefault();const [a,b]=pairs[Number(new FormData(e.currentTarget).get('pair'))];send('swaps',{action:'offer',offered:a.id,wanted:b.id});}}>
        <label>המטלה שלי תמורת מטלה אחרת<select name="pair">{pairs.map(([a,b],i)=><option key={i} value={i}>{a.title} ({a.points}) תמורת {b.title} ({b.points}) · {b.claimed_by_name}</option>)}</select></label>
        <button disabled={busy}>הצעת החלפה</button></form>:<p>אין כרגע זוג מטלות אישיות מתאים להחלפה.</p>}{status}</details>;
  }
  return <section className="box"><h2>הגדרות אישיות</h2>
    {o.invites&&link&&<p><a className="touch-link" target="_blank" rel="noreferrer" href={'https://wa.me/?text='+encodeURIComponent('הצטרפו לבית שלנו ב־Domus '+link)}>שיתוף הזמנה בוואטסאפ</a></p>}
    {o.preferences&&<details><summary>העדפות למטלות</summary>
      <form onSubmit={e=>{e.preventDefault();send('preferences',Object.fromEntries([...new FormData(e.currentTarget)].map(([k,v])=>[k,+v])));}}>
        {Object.entries(CATEGORIES).map(([k,v])=><label key={k}>{v}<select name={k} defaultValue={data.preferences[k]||0}><option value="0">אדיש</option><option value="1">מעדיף</option><option value="-1">מעדיף להימנע</option></select></label>)}
        <button disabled={busy}>שמירת העדפות</button>
      </form></details>}
    {o.vacation&&<details><summary>מצב חופשה {data.vacation_until||''}</summary>
      <p>עד סוף התאריך שנבחר לא יישלחו התראות ולא יוקצו בוררויות חדשות. מטלות קיימות נשארות באחריותך.</p>
      <form key={data.vacation_until} onSubmit={e=>{e.preventDefault();send('vacation',{until:new FormData(e.currentTarget).get('until')});}}>
        <label>עד תאריך<input type="date" name="until" required defaultValue={data.vacation_until||''}/></label>
        <button disabled={busy}>הפעלת חופשה</button><button disabled={busy} type="button" className="secondary" onClick={()=>send('vacation',{until:null})}>סיום חופשה</button>
      </form></details>}
    {o.pwa&&<details><summary>התקנה בטלפון</summary>
      {installation?<button onClick={()=>{installation.prompt();promptInstall(null);}}>התקנה</button>:<p>בתפריט הדפדפן או בתפריט השיתוף באייפון בחרו בהוספה למסך הבית.</p>}</details>}
    {(o.push||o.pwa)&&<details><summary>התראות במכשיר</summary>
      {data.publicKey?<button disabled={busy} onClick={()=>push(false)}>הרשמה להתראות</button>:<p>ההרשמה אינה פעילה בשרת.</p>}
      <button className="secondary" disabled={busy} onClick={()=>push(true)}>ביטול הרשמה</button></details>}
    {o.feedback&&<details><summary>משוב ודיווח על תקלה</summary>
      <form onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;if(await send('feedback',Object.fromEntries(new FormData(form))))form.reset();}}>
        <label>סוג פנייה<select name="kind"><option value="bug">תקלה</option><option value="idea">רעיון</option></select></label>
        <label>הודעה למפתחים ללא פרטים אישיים<textarea name="message" maxLength={800} required/></label>
        <button disabled={busy}>שליחה לצוות</button>
      </form></details>}{status}</section>;
}
