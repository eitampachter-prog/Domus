import { api } from '../../../lib/api.js';
import { Empty } from '../../components.js';
import { when } from '../../../lib/labels.js';
import { milestonesFor } from '../../../lib/milestones.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'הנקודות שלי' };

export default async function PointsPage() {
  const { data } = await api('/ledger');
  return (
    <>
      <h1>הנקודות שלי</h1>
      <section className="score-panel">
        <h2>יתרה כוללת</h2>
        <strong>{data.balance} נק׳</strong>
        <p>יתרת פתיחה {data.opening} · נצברו {data.balance - data.opening} נק׳</p>
        <a href="/activity">להשוואת התרומה בבית</a>
      </section>
      <section className="box" aria-labelledby="milestones-title">
        <h2 id="milestones-title">אבני דרך אישיות</h2>
        {(() => {
          const { reached, next } = milestonesFor(data.count);
          return (
            <>
              {reached.length ? (
                <ul>
                  {reached.map((m) => <li key={m.at}><strong>{m.title}.</strong> {m.text}</li>)}
                </ul>
              ) : <p>אבן הדרך הראשונה מחכה לכם. היא נפתחת אחרי שמטלה נזקפת לכם.</p>}
              {next && <p>הבאה בתור: {next.title}, עוד {next.remaining} {next.remaining === 1 ? 'מטלה' : 'מטלות'}.</p>}
              <p><small>אבני הדרך משקפות את עצמכם בלבד. הן לא משנות את הניקוד ולא מציגות השוואה לשותפים.</small></p>
            </>
          );
        })()}
      </section>
      <h2>היסטוריית ניקוד</h2>
      {data.count > data.entries.length && <p>מוצגות {data.entries.length} הפעולות האחרונות מתוך {data.count}. היתרה כוללת את כולן.</p>}
      {data.entries.length ? (
        <table className="ledger">
          <caption className="sr">נקודות שנזקפו</caption>
          <thead><tr><th scope="col">מטלה</th><th scope="col">נקודות</th><th scope="col">מתי</th></tr></thead>
          <tbody>
            {data.entries.map((e) => (
              <tr key={e.id}><th scope="row"><a href={`/tasks/${e.task_id}`}>{e.title}</a></th><td>+{e.points}</td><td><time dateTime={e.created_at}>{when(e.created_at)}</time></td></tr>
            ))}
            <tr><th scope="row">יתרת פתיחה</th><td>{data.opening}</td><td /></tr>
          </tbody>
        </table>
      ) : <Empty title="עוד לא נצברו נקודות"><p>נקודות נזקפות אחרי שמטלה מאומתת. <a href="/board">לבחירת מטלה מהלוח</a></p></Empty>}
    </>
  );
}
