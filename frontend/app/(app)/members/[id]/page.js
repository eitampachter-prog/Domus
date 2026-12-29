import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { api } from '../../../../lib/api.js';
import { eventText, when } from '../../../../lib/labels.js';
import { requireMe } from '../../../../lib/session.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'פרופיל שותף' };

export default async function MemberPage({ params }) {
  const me = await requireMe();
  const { id } = await params;
  // One's own profile is the settings screen.
  if (id === String(me.id)) redirect('/settings');
  const { ok, data } = await api(`/members/${encodeURIComponent(id)}`);
  if (!ok) notFound();
  const { member, events } = data;
  const joined = new Date(member.created_at).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', dateStyle: 'long' });
  return (
    <>
      <h1>{member.name}</h1>
      <p className="hint">הצטרפות לדירה: <time dateTime={member.created_at}>{joined}</time></p>
      <section className="box" aria-labelledby="recent-actions">
        <h2 id="recent-actions">פעולות אחרונות</h2>
        {events.length ? (
          <ul className="events">
            {events.map((e) => (
              <li key={e.id}>
                <span>{e.task_id ? <Link href={`/tasks/${e.task_id}`}>{eventText(e)}</Link> : eventText(e)}</span>{' '}
                <time dateTime={e.created_at}>{when(e.created_at)}</time>
              </li>
            ))}
          </ul>
        ) : <p>עוד אין פעולות להצגה.</p>}
      </section>
    </>
  );
}
