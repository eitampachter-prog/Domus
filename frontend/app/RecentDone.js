import { CategoryTile, Points, StatusChip } from './components.js';
import Dispute from './Dispute.js';
import { when } from '../lib/labels.js';

export default function RecentDone({ tasks }) {
  if (!tasks?.length) return null;
  return (
    <section aria-labelledby="done-title">
      <h2 id="done-title">בוצעו לאחרונה</h2>
      <ul className="cards">
        {tasks.map((t) => (
          <li key={t.id} className="card task">
            <div className="task-head">
              <CategoryTile category={t.category} />
              <div className="grow">
                <p className="kicker">{t.claimed_by_name} · {when(t.completed_at)}</p>
                <h3><a href={`/tasks/${t.id}`}>{t.title}</a></h3>
              </div>
              <Points value={t.points} />
            </div>
            <div className="inset"><StatusChip status={t.status} /></div>
            {t.can_dispute && <Dispute id={t.id} title={t.title} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
