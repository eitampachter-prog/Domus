import { api } from '../../../lib/api.js';
import { Empty } from '../../components.js';
import { when } from '../../../lib/labels.js';
import { milestonesFor } from '../../../lib/milestones.js';

export const dynamic = 'force-dynamic';

const monthName = (month) =>
  new Date(`${month}-01T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const metadata = { title: 'הנקודות שלי' };

export default async function PointsPage() {
  const { data } = await api('/ledger');
  return (
    <>
      <h1>הנקודות שלי</h1>
      <section className="score-panel">
        <h2>הנקודות החודש</h2>
        <strong><bdi dir="ltr">{data.balance}</bdi> נק׳</strong>
        <p>מקום {data.rank} בבית · הנקודות תקפות עד סוף החודש</p>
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
      <h2>היסטוריית ניקוד החודש</h2>
      {data.monthCount > data.entries.length && <p>מוצגות {data.entries.length} הפעולות האחרונות מתוך {data.monthCount}. היתרה כוללת את כולן.</p>}
      {data.entries.length || data.carry || data.opening ? (
        <table className="ledger">
          <caption className="sr">נקודות שנזקפו</caption>
          <thead><tr><th scope="col">מטלה</th><th scope="col">נקודות</th><th scope="col">מתי</th></tr></thead>
          <tbody>
            {data.entries.map((e) => (
              <tr key={e.id}><th scope="row"><a href={`/tasks/${e.task_id}`}>{e.title}</a></th><td>+{e.points}</td><td><time dateTime={e.created_at}>{when(e.created_at)}</time></td></tr>
            ))}
            {data.carry !== 0 && <tr><th scope="row">{data.carry > 0 ? 'בונוס מקום ראשון בחודש שעבר' : 'גרעון מקום אחרון בחודש שעבר'}</th><td><bdi dir="ltr">{data.carry > 0 ? `+${data.carry}` : `−${-data.carry}`}</bdi></td><td /></tr>}
            {data.opening !== 0 && <tr><th scope="row">יתרת פתיחה</th><td>{data.opening}</td><td /></tr>}
          </tbody>
        </table>
      ) : <Empty title="עוד לא נצברו נקודות החודש"><p>נקודות נזקפות אחרי שמטלה מאומתת. <a href="/board">לבחירת מטלה מהלוח</a></p></Empty>}
      <section aria-labelledby="history-title">
        <h2 id="history-title">חודשים קודמים</h2>
        {data.history.length ? data.history.map((h) => (
          <details key={h.month} className="box">
            <summary>{monthName(h.month)}</summary>
            <table className="ledger">
              <caption className="sr">מאזן הנקודות בבית, {monthName(h.month)}</caption>
              <thead><tr><th scope="col">שם</th><th scope="col">נקודות</th><th scope="col">מקום</th></tr></thead>
              <tbody>
                {h.members.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.name}</th>
                    <td><bdi dir="ltr">{m.balance}</bdi></td>
                    <td>{m.rank}{h.winners.includes(m.id) && ' · בונוס לחודש שאחריו'}{h.losers.includes(m.id) && ' · גרעון לחודש שאחריו'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )) : <p>כאן יופיעו המאזנים אחרי שיסתיים חודש עם נקודות.</p>}
      </section>
    </>
  );
}
