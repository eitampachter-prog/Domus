import Announce from './Announce.js';
import Icon from './icons.js';
import { CATEGORIES, COMPLEXITY, MESSAGES, STATUS, eventText, when } from '../lib/labels.js';
import { claimTask } from './actions.js';

export function Flash({ code }) {
  const text = MESSAGES[code] ?? '';
  return <><p className="message">{text}</p><Announce text={text} /></>;
}

export function StatusChip({ status }) {
  const [icon, label, kind] = STATUS[status] ?? ['open', status, 'completed'];
  return <span className={`chip ${kind}`}><Icon name={icon} /> {label}</span>;
}

export function Points({ value }) {
  return <strong className="points"><Icon name="bolt" /> {value} נק׳</strong>;
}

export const CATEGORY_ICONS = { cleaning: 'sponge', shopping: 'cart', bills: 'receipt', maintenance: 'gear', other: 'sparkle' };

export function CategoryTile({ category }) {
  return <span className={`tile ${category}`} aria-hidden="true"><Icon name={CATEGORY_ICONS[category] ?? 'sparkle'} /></span>;
}

// With meId, an open chore published by someone else can be claimed from the card.
export function TaskCard({ task, meId }) {
  return (
    <li className="card task">
      <div className="task-head">
        <CategoryTile category={task.category} />
        <div className="grow">
          <p className="kicker">{CATEGORIES[task.category]} · פורסם ע״י {task.published_by_name}</p>
          <h3><a href={`/tasks/${task.id}`}>{task.title}</a></h3>
        </div>
        <Points value={task.points} />
      </div>
      <div className="inset">
        <StatusChip status={task.status} />
        <span>מורכבות {COMPLEXITY[task.complexity]}</span>
        {task.due_on && <span>עד {task.due_on.split('-').reverse().join('/')}</span>}
        {task.sharing && task.status === 'claimed' && <span>פתוחה לביצוע משותף</span>}
      </div>
      <div className="task-foot">
        <span className="hint">{task.claimed_by_name ? `בביצוע של ${task.claimed_by_name}` : ''}</span>
        {meId && task.status === 'open' && task.published_by !== meId ? (
          <form action={claimTask}><input type="hidden" name="id" value={task.id} /><button aria-label={`לקחת: ${task.title}`}>לקחת</button></form>
        ) : (
          <a className="button secondary" href={`/tasks/${task.id}`} aria-label={`לפרטים: ${task.title}`}>לפרטים</a>
        )}
      </div>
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

// A member's or the home's picture, or the first letter of the name. Decorative: the name is next to it.
export function Avatar({ name, photo, className = 'av' }) {
  return <span className={className} aria-hidden="true">{photo ? <img src={`/photos/${photo}`} alt="" /> : name.slice(0, 1)}</span>;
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
