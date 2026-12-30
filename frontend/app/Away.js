// Vacation mode: the chip next to a member's name, the reminder to the person who is on vacation,
// and the control in the profile. `until` is the last day of the vacation, as 'YYYY-MM-DD'.
import Icon from './icons.js';
import { setAway } from './actions.js';

const show = (day) => day.split('-').reverse().join('/');
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' }).format(new Date());

export function AwayChip({ until }) {
  if (!until) return null;
  return <small className="away-chip"><Icon name="plane" /> בחופשה עד <bdi>{show(until).slice(0, 5)}</bdi></small>;
}

export function AwayBanner({ until }) {
  return (
    <form action={setAway} className="notice">
      <input type="hidden" name="back" value="home" />
      <p><Icon name="plane" /> מצב חופשה פעיל{until ? ` עד ${show(until)}` : ''}. בזמן הזה אי אפשר לקחת או לפרסם מטלות, והנקודות שלך נשמרות.</p>
      <button className="secondary">חזרתי מהחופשה</button>
    </form>
  );
}

export function AwaySettings({ until }) {
  return (
    <section aria-labelledby="away" className="box">
      <h2 id="away"><Icon name="plane" /> מצב חופשה</h2>
      <p>{until
        ? <>מצב החופשה פעיל עד {show(until)}. שאר השותפים רואים את זה.</>
        : 'נוסעים לתקופה ארוכה? אפשר להפעיל מצב חופשה. מטלות שלקחת יחזרו ללוח, לא יגיעו התראות או בוררויות, והנקודות יישמרו.'}</p>
      <form action={setAway} className="new" key={until ?? ''}>
        <label>{until ? 'תאריך חזרה חדש' : 'בחופשה עד (כולל)'} <input type="date" name="until" required min={today()} defaultValue={until ?? ''} /></label>
        <button>{until ? 'עדכון התאריך' : 'הפעלת מצב חופשה'}</button>
      </form>
      {until && <form action={setAway}><button className="secondary">חזרתי מהחופשה</button></form>}
    </section>
  );
}
