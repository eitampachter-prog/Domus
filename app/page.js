import { getBoard } from '../lib/db.js';
import { CATEGORIES, COMPLEXITY } from '../lib/points.js';
import { requireMember } from '../lib/session.js';
import { signOut } from './auth/actions.js';
import { claim, complete, publish, release } from './actions.js';

export const dynamic = 'force-dynamic';

const MESSAGES = {
  published: 'המטלה פורסמה',
  claimed: 'המטלה נלקחה',
  released: 'המטלה הוחזרה ללוח',
  completed: 'המטלה הושלמה והנקודות נזקפו',
  taken: 'אי אפשר לקחת את המטלה הזו: היא כבר נלקחה, או שפרסמתם אותה בעצמכם',
  invalid: 'חסרים פרטים',
  failed: 'הפעולה לא בוצעה',
};
const STATUS = { open: '🟢 פתוחה', claimed: '👤 נלקחה', completed: '✅ הושלמה' };

export default async function Page({ searchParams }) {
  const me = await requireMember();
  const params = await searchParams;
  const { members, tasks } = await getBoard();
  const name = (id) => members.find((m) => m.id === id)?.name ?? '';

  return (
    <main id="main">
      <h1>לוח מטלות · דירת הרצל 12</h1>
      <div className="who">
        <span>מחוברים בתור <strong>{me.name}</strong></span>
        <form action={signOut}><button className="secondary">התנתקות</button></form>
      </div>
      <p role="status" className="message">{MESSAGES[params.msg] ?? ''}</p>

      <h2>זירת קארמה</h2>
      <ol className="balances">
        {members.map((m) => (
          <li key={m.id} data-member={m.id}><span>{m.name}</span> <strong>⚡ {m.balance} נק׳</strong></li>
        ))}
      </ol>

      <h2>מטלות</h2>
      <ul className="tasks">
        {tasks.map((t) => (
          <li key={t.id}>
            <h3>{t.title}</h3>
            <p>
              {CATEGORIES[t.category]} · מורכבות {COMPLEXITY[t.complexity]} · <strong>⚡ {t.points} נק׳</strong>
            </p>
            <p className={`chip ${t.status}`}>
              {STATUS[t.status]}{t.claimed_by ? ` · ${name(t.claimed_by)}` : ''} · פורסם ע״י {name(t.published_by)}
            </p>
            <form>
              <input type="hidden" name="id" value={t.id} />
              {t.status === 'open' && t.published_by !== me.id && <button formAction={claim}>לקחת משימה</button>}
              {t.status === 'claimed' && t.claimed_by === me.id && (
                <>
                  <button formAction={complete}>סיימתי</button>
                  <button formAction={release} className="secondary">להחזיר ללוח</button>
                </>
              )}
            </form>
          </li>
        ))}
      </ul>

      <h2>מטלה חדשה</h2>
      <form action={publish} className="new">
        <label>כותרת <input name="title" required maxLength={120} /></label>
        <label>קטגוריה
          <select name="category">{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label>מורכבות
          <select name="complexity">{Object.entries(COMPLEXITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <button>פרסום ללוח</button>
      </form>
    </main>
  );
}
