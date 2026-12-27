import Icon from '../icons.js';
import { readAlerts } from '../actions.js';
import { eventText, when } from '../../lib/labels.js';
import Link from 'next/link';
import { api } from '../../lib/api.js';
import { requireMe } from '../../lib/session.js';
import { Events, Flash, TaskCard } from '../components.js';

export const dynamic = 'force-dynamic';

const MINE = ['claimed', 'rejected', 'pending_verification', 'needs_review'];

export default async function Dashboard({ searchParams }) {
  const me = await requireMe();
  const { msg } = await searchParams;
  const [{ data }, all] = await Promise.all([api('/dashboard'), api('/tasks')]);
  const tasks = all.data.tasks;
  const suggested=tasks.filter(t=>t.status==='open'&&t.published_by!==me.id&&data.preferences?.[t.category]===1).slice(0,3);
  const balance = data.members.find((m) => m.id === me.id)?.balance ?? 0;
  const mine = tasks.filter((t) => (t.claimed_by === me.id || t.helpers?.includes(me.id)) && MINE.includes(t.status));
  const house = tasks.filter((t) => !mine.includes(t) && !['completed', 'cancelled'].includes(t.status))
    .sort((a,b)=>(data.preferences?.[b.category]??0)-(data.preferences?.[a.category]??0)).slice(0,5);
  const count = (status) => tasks.filter((t) => t.status === status).length;

  return (
    <>
      <p className="pill"><Icon name="home" /> {me.household_name}</p>
      <h1>היי {me.name}, איזה כיף שחזרת!</h1>
      <Flash code={msg} />
      {!!suggested.length&&<section className="box"><h2>לפי ההעדפות שלך</h2>
        {suggested.map(t=><p key={t.id}><Link href={`/tasks/${t.id}`}>{t.title} · {t.points} נק׳</Link></p>)}</section>}
      {data.developer && <Link href="/admin">ניהול המערכת</Link>}
      {!!data.alerts?.length && <details className="box">
        <summary>התראות חדשות ({data.alerts.length})</summary>
        {data.alerts.map(e => <p key={e.id}><Link href={`/tasks/${e.task_id}`}>
          {eventText({type:e.type,member_name:e.name,task_title:e.title})}</Link></p>)}
        <form action={readAlerts}><button name="through" value={data.alerts.at(-1).id}>סימון המוצגות כנקראו</button></form>
      </details>}
      {!!data.scheduled?.length && <details className="box">
        <summary>מטלות חוזרות מתוכננות ({data.scheduled.length})</summary>
        {data.scheduled.map(t => <p key={t.id}><Link href={`/tasks/${t.id}`}>{t.title} · {when(t.available_at)}</Link></p>)}
      </details>}
      <section aria-labelledby="bal" className="box">
        <div className="row">
          <div><h2 id="bal">הנקודות שלי</h2><p className="total">{balance} נק׳</p></div>
          <span className="star" aria-hidden="true"><Icon name="star" /></span>
        </div>
        <div className="row">
          {data.members.filter((m) => m.id !== me.id).map((m) => <span key={m.id} className="pill">{m.name} {m.balance}</span>)}
          <Link href="/points">להיסטוריית הניקוד ‹</Link>
        </div>
      </section>
      {data.toReview > 0 && (
        <p className="notice"><Icon name="search" /> {data.toReview} מטלות מחכות לבדיקה שלך. <Link href="/review">לבדיקה</Link></p>
      )}
      <ul className="stats">
        <li><b>{count('open')}</b> פתוחות</li>
        <li><b>{count('claimed')}</b> בביצוע</li>
        <li><b>{count('completed')}</b> הושלמו</li>
      </ul>
      <section aria-labelledby="mine">
        <h2 id="mine">המטלות שלי</h2>
        {mine.length ? <ul className="cards">{mine.map((t) => <TaskCard key={t.id} task={t} />)}</ul> : (
          <div className="box center">
            <p>אין לך כרגע מטלות. אפשר לבחור אחת מהלוח.</p>
            <Link className="button" href="/board">ללוח המטלות</Link>
          </div>
        )}
      </section>
      <section aria-labelledby="house">
        <div className="row"><h2 id="house">מטלות בדירה</h2><Link href="/board">לכל המטלות ‹</Link></div>
        {house.length ? <ul className="cards">{house.map((t) => <TaskCard key={t.id} task={t} meId={me.id} />)}</ul> : <p>אין מטלות פתוחות בדירה.</p>}
      </section>
      <section aria-labelledby="recent">
        <h2 id="recent">מה קורה בבית</h2>
        <Events events={data.events} />
        <p><Link href="/activity">כל הפעילות</Link></p>
      </section>
    </>
  );
}
