import { CATEGORIES, COMPLEXITY, MESSAGES, STATUS, eventText, when } from '../lib/labels.js';

export function Flash({ code }) {
  return <p role="status" className="message">{MESSAGES[code] ?? ''}</p>;
}

export function StatusChip({ status }) {
  const [icon, label, kind] = STATUS[status] ?? ['•', status, 'completed'];
  return <span className={`chip ${kind}`}><span aria-hidden="true">{icon}</span> {label}</span>;
}

export function Points({ value }) {
  return <strong className="points"><span aria-hidden="true">⚡</span> {value} נק׳</strong>;
}

export function TaskCard({ task }) {
  return (
    <li className="card">
      <h3><a href={`/tasks/${task.id}`}>{task.title}</a></h3>
      <p>{CATEGORIES[task.category]} · מורכבות {COMPLEXITY[task.complexity]} · <Points value={task.points} /></p>
      <p><StatusChip status={task.status} />{task.claimed_by_name ? ` · ${task.claimed_by_name}` : ''} · פורסם ע״י {task.published_by_name}</p>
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

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <p className="empty-icon" aria-hidden="true">🏠</p>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
