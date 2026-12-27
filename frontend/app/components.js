import Icon from './icons.js';
import { CATEGORIES, COMPLEXITY, MESSAGES, STATUS, eventText, when } from '../lib/labels.js';
import { claimTask } from './actions.js';

export function Flash({ code }) {
  return <p role="status" className="message">{MESSAGES[code] ?? ''}</p>;
}

export function StatusChip({ status }) {
  const [icon, label, kind] = STATUS[status] ?? ['open', status, 'completed'];
  return <span className={`chip ${kind}`}><Icon name={icon} /> {label}</span>;
}

export function Points({ value }) {
  return <strong className="points"><Icon name="bolt" /> {value} נק׳</strong>;
}

// With meId, an open chore published by someone else can be claimed from the card.
export function TaskCard({ task, meId }) {
  return (
    <li className="card">
      <h3><a href={`/tasks/${task.id}`}>{task.title}</a></h3>
      <p>{CATEGORIES[task.category]} · מורכבות {COMPLEXITY[task.complexity]} · <Points value={task.points} /></p>
      {task.due_on && <p>עד {task.due_on.split('-').reverse().join('/')}</p>}
      {task.sharing && task.status === 'claimed' && <p>פתוחה לביצוע משותף</p>}
      <p><StatusChip status={task.status} />{task.claimed_by_name ? ` · ${task.claimed_by_name}` : ''} · פורסם ע״י {task.published_by_name}</p>
      {meId && task.status === 'open' && task.published_by !== meId && (
        <form action={claimTask}><input type="hidden" name="id" value={task.id} /><button>לקחת</button></form>
      )}
    </li>
  );
}

export function Events({ events }) {
  if (!events.length) return <p>עוד אין פעילות בבית.</p>;
  return (
    <ul className="events">
      {events.map((e) => (
        <li key={e.id ?? `${e.type}-${e.created_at}`}>
          <span>{eventText(e)}{e.note ? ` (${e.note})` : ''}</span> <time dateTime={e.created_at}>{when(e.created_at)}</time>
        </li>
      ))}
    </ul>
  );
}

export function Photo({ id, alt }) {
  if (!id) return null;
  return <img className="photo" src={`/photos/${id}`} alt={alt} loading="lazy" />;
}

export function Empty({ title, art, children }) {
  return (
    <div className="empty">
      {art ?? <p className="empty-icon" aria-hidden="true"><Icon name="home" /></p>}
      <h2>{title}</h2>
      {children}
    </div>
  );
}
