import Link from 'next/link';
import { api } from '../../../lib/api.js';
import { Empty, TaskCard } from '../../components.js';

export const dynamic = 'force-dynamic';

const FILTERS = [['', 'הכול'], ['open', 'פתוחות'], ['claimed', 'נלקחו'], ['needs_review', 'בבדיקה'], ['completed', 'הושלמו']];

export default async function Board({ searchParams }) {
  const { status = '' } = await searchParams;
  const safe = FILTERS.some(([v]) => v === status) ? status : '';
  const { data } = await api(`/tasks${safe ? `?status=${safe}` : ''}`);
  return (
    <>
      <h1>לוח מטלות</h1>
      <nav aria-label="סינון לפי סטטוס" className="filters">
        {FILTERS.map(([v, label]) => (
          <Link key={v} href={v ? `/board?status=${v}` : '/board'} aria-current={v === safe ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      {data.tasks.length ? <ul className="cards">{data.tasks.map((t) => <TaskCard key={t.id} task={t} />)}</ul> : (
        <Empty title="אין כאן מטלות עדיין">
          <p>הלוח ריק. מי יפתח את האתגר הראשון?</p>
          <Link className="button" href="/tasks/new">מטלה חדשה</Link>
        </Empty>
      )}
    </>
  );
}
