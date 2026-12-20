import { api } from '../../../lib/api.js';
import { Empty, Points } from '../../components.js';
import { when } from '../../../lib/labels.js';

export const dynamic = 'force-dynamic';

export default async function PointsPage() {
  const { data } = await api('/ledger');
  return (
    <>
      <h1>הנקודות שלי</h1>
      <section className="hero" aria-labelledby="b"><h2 id="b">יתרה</h2><p className="big"><Points value={data.balance} /></p></section>
      <h2>היסטוריה</h2>
      {data.entries.length ? (
        <table>
          <caption className="sr">נקודות שנזקפו</caption>
          <thead><tr><th scope="col">מטלה</th><th scope="col">נקודות</th><th scope="col">מתי</th></tr></thead>
          <tbody>
            {data.entries.map((e) => (
              <tr key={e.id}><th scope="row"><a href={`/tasks/${e.task_id}`}>{e.title}</a></th><td>+{e.points}</td><td><time dateTime={e.created_at}>{when(e.created_at)}</time></td></tr>
            ))}
            <tr><th scope="row">יתרת פתיחה</th><td>{data.opening}</td><td /></tr>
          </tbody>
        </table>
      ) : <Empty title="עוד לא נצברו נקודות"><p>נקודות נזקפות אחרי שמטלה מאומתת. אפשר לקחת מטלה מהלוח.</p></Empty>}
    </>
  );
}
