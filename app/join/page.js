import { redirect } from 'next/navigation';
import { getFreeMembers, getMemberByUser } from '../../lib/db.js';
import { requireUser } from '../../lib/session.js';
import { signOut } from '../auth/actions.js';
import { joinHome } from './actions.js';

export const dynamic = 'force-dynamic';

const ERRORS = { code: 'קוד ההזמנה שגוי.', taken: 'החשבון הזה כבר תפוס. בחרו אפשרות אחרת.' };

export default async function JoinPage({ searchParams }) {
  const user = await requireUser();
  if (await getMemberByUser(user.id)) redirect('/');
  const { error } = await searchParams;
  const free = await getFreeMembers();

  return (
    <main id="main">
      <h1>הצטרפות לדירת הרצל 12</h1>
      <p>שלום {user.name}. כדי להצטרף צריך את קוד ההזמנה של הבית.</p>
      <form action={joinHome} className="new">
        <label>קוד הזמנה <input name="code" required autoComplete="off" dir="ltr" /></label>
        <fieldset>
          <legend>מי אתם בבית?</legend>
          {free.map((m) => (
            <label key={m.id} className="choice"><input type="radio" name="member" value={m.id} /> {m.name} (דוגמה קיימת)</label>
          ))}
          <label className="choice"><input type="radio" name="member" value="new" defaultChecked /> שותף/ה חדש/ה</label>
        </fieldset>
        <p role="alert" className="error">{ERRORS[error] ?? ''}</p>
        <button>הצטרפות</button>
      </form>
      <form action={signOut}><button className="secondary">התנתקות</button></form>
    </main>
  );
}
