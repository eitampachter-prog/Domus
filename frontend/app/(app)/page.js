import Link from 'next/link';
import { api } from '../../lib/api.js';
import { requireMe } from '../../lib/session.js';
import { Empty, Events, Flash, Points, TaskCard } from '../components.js';

export const dynamic = 'force-dynamic';

export default async function Dashboard({ searchParams }) {
  const me = await requireMe();
  const { msg } = await searchParams;
  const { data } = await api('/dashboard');
  const mine = data.members.find((m) => m.id === me.id);
  const top = Math.max(1, ...data.members.map((m) => m.balance));

  return (
    <>
      <h1>הבית שלנו</h1>
      <Flash code={msg} />
      <section aria-labelledby="bal" className="hero">
        <h2 id="bal">היתרה שלך</h2>
        <p className="big"><Points value={mine?.balance ?? 0} /></p>
      </section>
      {data.toReview > 0 && (
        <p className="notice"><span aria-hidden="true">🔎</span> {data.toReview} מטלות מחכות לבדיקה שלך. <Link href="/review">לבדיקה</Link></p>
      )}
      <section aria-labelledby="karma">
        <h2 id="karma">זירת קארמה</h2>
        <ol className="balances">
          {data.members.map((m) => (
            <li key={m.id}>
              <span>{m.name}{m.id === me.id ? ' (אני)' : ''}</span>
              <Points value={m.balance} />
              <span className="bar" aria-hidden="true"><span style={{ width: `${Math.round((m.balance / top) * 100)}%` }} /></span>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="open">
        <h2 id="open">מטלות פתוחות</h2>
        {data.open.length ? <ul className="cards">{data.open.map((t) => <TaskCard key={t.id} task={t} />)}</ul> : (
          <Empty title="אין מטלות פתוחות">
            <p>הבית מסודר! אפשר לפרסם אתגר ראשון.</p>
            <Link className="button" href="/tasks/new">מטלה חדשה</Link>
          </Empty>
        )}
      </section>
      <section aria-labelledby="recent">
        <h2 id="recent">פעילות אחרונה</h2>
        <Events events={data.events} />
        <p><Link href="/activity">כל הפעילות</Link></p>
      </section>
    </>
  );
}
