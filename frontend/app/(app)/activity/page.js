import Link from 'next/link';
import { api } from '../../../lib/api.js';
import { Avatar, Events, Points } from '../../components.js';
import { WeekGraph } from './week.js';
import { AwayChip } from '../../Away.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'פעילות הבית' };

export default async function Activity() {
  const { data } = await api('/activity');
  const total = data.total ?? data.members.reduce((sum, member) => sum + member.completed, 0);
  return (
    <>
      <h1>פעילות הבית</h1>
      <section className="score-panel">
        <h2>מטלות שהושלמו בבית</h2>
        <strong>{total}</strong>
        <a href="/review">לבדיקות ולערעורים שלי</a>
      </section>
      <h2>השתתפות במטלות שהושלמו</h2>
      <p>מטלה משותפת נספרת פעם אחת לבית ופעם לכל משתתף.</p>
      <ul className="balances contributions">
        {data.members.map(m => (
          <li key={m.id}>
            <div className="row"><span className="named"><Avatar className="av soft" name={m.name} photo={m.avatar} /><strong><Link className="touch-link" href={`/members/${m.id}`}>{m.name}</Link></strong></span><AwayChip until={data.away[m.id]} /><Points value={m.balance} /></div>
            {m.level && <small>{m.level.title}</small>}
            <div className="row">
              <span>{m.completed} מתוך {total}</span>
              <span>{total ? Math.round(100 * m.completed / total) : 0}%</span>
            </div>
            <progress aria-label={`מטלות שהושלמו על ידי ${m.name}`} max={total || 1} value={m.completed} />
          </li>
        ))}
      </ul>
      <WeekGraph />
      <h2>מה קרה לאחרונה</h2>
      <Events events={data.events} />
    </>
  );
}
