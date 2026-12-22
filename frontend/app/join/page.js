import { redirect } from 'next/navigation';
import { api } from '../../lib/api.js';
import { requireUser } from '../../lib/session.js';
import { signOut } from '../auth/actions.js';
import { createHome, joinHome } from '../actions.js';

export const dynamic = 'force-dynamic';

const ERRORS = {
  bad_code: 'קוד ההזמנה לא נמצא. בדקו אותו עם מי שהזמין אתכם.',
  unavailable: 'לא אפשר להצטרף עם האפשרות הזאת. בחרו אפשרות אחרת.',
  already_member: 'כבר יש לכם בית.',
  invalid: 'חסרים פרטים.',
};

export default async function Join({ searchParams }) {
  const user = await requireUser();
  const me = (await api('/me')).data.me;
  if (me) redirect('/');
  const { code, error } = await searchParams;
  const preview = code ? await api(`/households/preview?code=${encodeURIComponent(code)}`) : null;

  return (
    <main id="main">
      <h1>ברוכים הבאים ל־Domus</h1>
      <p>שלום {user.name}. כדי להתחיל צריך בית: אפשר ליצור בית חדש או להצטרף לבית קיים עם קוד הזמנה.</p>
      <p role="alert" className="error">{ERRORS[error] ?? (preview && !preview.ok ? ERRORS.bad_code : '')}</p>

      <section aria-labelledby="join">
        <h2 id="join">הצטרפות עם קוד</h2>
        {preview?.ok ? (
          <form action={joinHome} className="new">
            <p>הבית: <strong>{preview.data.household.name}</strong></p>
            <input type="hidden" name="code" value={code} />
            <fieldset>
              <legend>מי אתם בבית?</legend>
              {preview.data.free.map((m) => (
                <label key={m.id} className="choice"><input type="radio" name="member" value={m.id} /> {m.name} (חשבון קיים בבית)</label>
              ))}
              <label className="choice"><input type="radio" name="member" value="new" defaultChecked /> שותף/ה חדש/ה</label>
            </fieldset>
            <label>איך לקרוא לכם? (לשותף/ה חדש/ה) <input name="name" defaultValue={user.name} maxLength={40} /></label>
            <button>הצטרפות</button>
          </form>
        ) : (
          <form method="get" className="new">
            <label>קוד הזמנה <input name="code" required autoComplete="off" dir="ltr" defaultValue={code ?? ''} /></label>
            <button>המשך</button>
          </form>
        )}
      </section>

      <section aria-labelledby="create">
        <h2 id="create">יצירת בית חדש</h2>
        <form action={createHome} className="new">
          <label>שם הבית <input name="name" required maxLength={60} placeholder="למשל: דירת הרצל 12" /></label>
          <label>השם שלי <input name="memberName" required maxLength={40} defaultValue={user.name} /></label>
          <button>יצירת בית</button>
        </form>
      </section>
      <form action={signOut}><button className="secondary">התנתקות</button></form>
    </main>
  );
}
