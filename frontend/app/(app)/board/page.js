import Pilot from '../../Pilot.js';
import Link from 'next/link';
import { api } from '../../../lib/api.js';
import { Empty, TaskCard } from '../../components.js';
import { EMPTY_BOARD } from '../../art.js';
import { Art } from '../../brand.js';

export const dynamic = 'force-dynamic';

const FILTERS = [['', 'הכול'], ['open', 'פתוחות'], ['claimed', 'נלקחו'], ['needs_review', 'בבדיקה'], ['completed', 'הושלמו']];

export default async function Board({ searchParams }) {
  const [{data:profile},pilot,all]=await Promise.all([api('/me'),api('/pilot'),api('/tasks?status=claimed')]);
  const { status = '' } = await searchParams;
  const safe = FILTERS.some(([v]) => v === status) ? status : '';
  const { data } = await api(`/tasks${safe ? `?status=${safe}` : ''}`);
  return (
    <>
      <h1>לוח מטלות</h1>
      {pilot.ok&&<Pilot board data={pilot.data} tasks={all.data.tasks} me={profile.me.id}/>}
      <nav aria-label="סינון לפי סטטוס" className="filters">
        {FILTERS.map(([v, label]) => (
          <Link key={v} href={v ? `/board?status=${v}` : '/board'} aria-current={v === safe ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      {data.tasks.length ? <ul className="cards">{data.tasks.map((t) => <TaskCard key={t.id} task={t} />)}</ul> : (
        <Empty title={safe && safe !== 'open' ? 'אין כאן מטלות עדיין' : 'אין מטלות פתוחות כרגע!'} art={<Art svg={EMPTY_BOARD} width={220} />}>
          <p>נראה שהכול בשליטה. יש משהו חדש שכדאי להוסיף ללוח?</p>
          <Link className="button wide" href="/tasks/new">+ יצירת מטלה חדשה</Link>
          <p><Link href="/">חזרה למסך הבית</Link></p>
        </Empty>
      )}
    </>
  );
}
