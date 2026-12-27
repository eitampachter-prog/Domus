import { api } from '../../../lib/api.js';
import { weekGraph } from '../../../lib/week.js';

// The home's total only, never per person. Screen readers get one full sentence for each day,
// and the number above every bar carries the meaning without color.
export async function WeekGraph() {
  const { ok, data } = await api('/activity/week');
  if (!ok) return null; // the rest of the page still works without the graph
  const { total, summary, bars } = weekGraph(data.days);
  return (
    <section className="box" aria-labelledby="week-title">
      <h2 id="week-title">הפעילות של הבית השבוע</h2>
      {total === 0 ? <p>עדיין אין פעילות השבוע. כשמישהו יסיים מטלה, היא תופיע כאן.</p> : (
        <>
          <p>{summary}</p>
          <ol className="week">
            {bars.map((b) => (
              <li key={b.day}>
                <span className="sr">{b.text}</span>
                <span aria-hidden="true">
                  <b>{b.completed}</b>
                  <span className="week-bar">{b.completed > 0 && <i style={{ height: `${b.height}%` }} />}</span>
                  <b>{b.label}</b>
                  <small>{b.date}</small>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
