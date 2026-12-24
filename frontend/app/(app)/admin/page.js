import { notFound, redirect } from 'next/navigation';
import { api } from '../../../lib/api.js';

export const dynamic = 'force-dynamic';

async function setDemand(form) {
  'use server';
  const enabled = form.get('enabled');
  if (!['yes','no'].includes(enabled)) notFound();
  const result = await api('/admin/demand', {method:'POST', body:{enabled:enabled === 'yes'}});
  if (!result.ok) notFound();
  redirect('/admin');
}

export default async function Admin() {
  const r = await api('/admin');
  if (!r.ok) notFound();
  const metrics = { homes:'בתים', users:'משתמשים רשומים בבתים', completed:'מטלות שהושלמו',
    verifying:'באימות', pending:'ממתינות לבדיקה אנושית', appeals:'מתוכן בערעור' };
  return <section><h1>ניהול המערכת</h1><p>נתונים מכל הבתים</p>
    <dl className="box">{Object.entries(metrics).map(([key,label]) =>
      <div className="row" key={key}><dt>{label}</dt><dd>{r.data[key]}</dd></div>)}</dl>
    <form action={setDemand} className="box">
      <h2>תוספת ניקוד לפי ביקוש</h2>
      <p>התוספת {r.data.demand_bonus ? 'פעילה' : 'כבויה'}. שינוי יחול על מטלות חדשות בכל הבתים, כולל החזרה הבאה. מטלות קיימות ישמרו על הכללים שלהן.</p>
      <button name="enabled" value={r.data.demand_bonus ? 'no' : 'yes'}>
        {r.data.demand_bonus ? 'כיבוי התוספת למטלות חדשות' : 'הפעלת התוספת למטלות חדשות'}
      </button>
    </form>
  </section>;
}
