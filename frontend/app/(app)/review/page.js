import { api } from '../../../lib/api.js';
import { Empty, TaskCard } from '../../components.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'בדיקות ממתינות' };

export default async function Review() {
  const { data } = await api('/review');
  const appeals = data.tasks.filter(t => t.appealed);
  const uncertain = data.tasks.filter(t => !t.appealed);
  return (
    <>
      <h1>בדיקות ממתינות</h1>
      <p>כאן מופיעות רק מטלות שבאפשרותך לבדוק. פתיחת מטלה מאפשרת להשוות תמונות ולהכריע.</p>
      {[[appeals, 'ערעורים'], [uncertain, 'אימות שלא הוכרע']].map(([tasks, title]) =>
        tasks.length > 0 && (
          <section key={title}>
            <h2 className="row">{title}<span className="count-pill">{tasks.length}</span></h2>
            <ul className="cards">{tasks.map(t => <TaskCard key={t.id} task={t} />)}</ul>
          </section>
        )
      )}
      {!data.tasks.length && <Empty title="אין בדיקות ממתינות"><a href="/activity">לפעילות הבית</a></Empty>}
    </>
  );
}
