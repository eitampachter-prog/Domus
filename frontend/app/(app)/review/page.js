import { api } from '../../../lib/api.js';
import { Empty, TaskCard } from '../../components.js';

export const dynamic = 'force-dynamic';

export default async function Review() {
  const { data } = await api('/review');
  return (
    <>
      <h1>בדיקות ממתינות</h1>
      <p>מטלות שה־AI לא יכול היה להכריע בהן, ומחלוקות שבהן נבחרתם לבורר. בורר הוא שותף שלא פרסם את המטלה ולא ביצע אותה. מי שביצע את המטלה לא יכול להחליט עליה.</p>
      {data.tasks.length ? <ul className="cards">{data.tasks.map((t) => <TaskCard key={t.id} task={t} />)}</ul> : (
        <Empty title="אין מה לבדוק"><p>כל המטלות טופלו.</p></Empty>
      )}
    </>
  );
}
