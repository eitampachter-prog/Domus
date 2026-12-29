import Pilot from '../../Pilot.js';
import Link from 'next/link';
import { api } from '../../../lib/api.js';
import { STATUS_FILTERS, boardFilters, boardHref } from '../../../lib/board.js';
import { CATEGORIES } from '../../../lib/labels.js';
import { Empty, TaskCard } from '../../components.js';
import RecentDone from '../../RecentDone.js';
import { EMPTY_BOARD } from '../../art.js';
import { Art } from '../../brand.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'לוח מטלות' };

export default async function Board({ searchParams }) {
  const params = await searchParams;
  const [{ data: profile }, pilot, all, { data }, recent] = await Promise.all([api('/me'), api('/pilot'), api('/tasks?status=claimed'), api('/tasks'), api('/tasks/recent')]);
  const { categories, areas, selected, shown } = boardFilters(data.tasks, params);
  const { status, category, area } = selected;
  const narrowed = Boolean(category || area);
  return (
    <>
      <h1>לוח מטלות</h1>
      {pilot.ok&&<Pilot board data={pilot.data} tasks={all.data.tasks} me={profile.me.id}/>}
      <nav aria-label="סינון לפי סטטוס" className="filters">
        {STATUS_FILTERS.map(([v, label]) => (
          <Link key={v} href={boardHref({ ...selected, status: v })} aria-current={v === status ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      {(categories.length > 1 || areas.length > 0) && (
        // The key resets the uncontrolled selects when a link changes the filters.
        <form key={boardHref(selected)} action="/board" role="search" aria-label="סינון לפי סוג ואזור" className="board-search">
          {status && <input type="hidden" name="status" value={status} />}
          <label>סוג המטלה
            <select name="category" defaultValue={category}>
              <option value="">כל הסוגים</option>
              {categories.map((c) => <option key={c} value={c}>{CATEGORIES[c]}</option>)}
            </select>
          </label>
          {areas.length > 0 && (
            <label>אזור בבית
              <select name="area" defaultValue={area}>
                <option value="">כל האזורים</option>
                {areas.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </label>
          )}
          <button>סינון</button>
        </form>
      )}
      {narrowed && (
        <p>{shown.length === 1 ? 'נמצאה מטלה אחת · ' : shown.length > 1 ? `נמצאו ${shown.length} מטלות · ` : ''}<Link href={boardHref({ status })}>ניקוי הסינון</Link></p>
      )}
      {shown.length > 0 && <h2 className="sr">המטלות בלוח</h2>}
      {shown.length ? <ul className="cards">{shown.map((t) => <TaskCard key={t.id} task={t} />)}</ul> : narrowed ? (
        <Empty title="אין מטלות שמתאימות לסינון">
          <p>אפשר לבחור סוג או אזור אחר, או לנקות את הסינון.</p>
        </Empty>
      ) : (
        <Empty title={status && status !== 'open' ? 'אין כאן מטלות עדיין' : 'אין מטלות פתוחות כרגע!'} art={<Art svg={EMPTY_BOARD} width={220} />}>
          <p>נראה שהכול בשליטה. יש משהו חדש שכדאי להוסיף ללוח?</p>
          <Link className="button wide" href="/tasks/new">+ יצירת מטלה חדשה</Link>
          <p><Link href="/">חזרה למסך הבית</Link></p>
        </Empty>
      )}
      {!status && !narrowed && <RecentDone tasks={recent.data.tasks} />}
    </>
  );
}
