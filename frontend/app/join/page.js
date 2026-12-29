import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { api } from '../../lib/api.js';
import { requireUser } from '../../lib/session.js';
import { signOut } from '../auth/actions.js';
import { createHome, joinHome } from '../actions.js';
import { Brand, Step } from '../brand.js';
import DeleteAccount from '../DeleteAccount.js';
import { MESSAGES } from '../../lib/labels.js';

export const dynamic = 'force-dynamic';

const ERRORS = {
  bad_code: 'קוד ההזמנה לא נמצא. כדאי לבדוק אותו עם מי ששלח את ההזמנה.',
  unavailable: 'לא אפשר להצטרף עם האפשרות הזאת. יש לבחור אפשרות אחרת.',
  already_member: 'כבר יש לך בית.',
  invalid: 'חסרים פרטים.',
  delete_failed: MESSAGES.delete_failed,
};

const LEFT = {
  left: 'עזבת את הבית. המטלות שלקחת חזרו ללוח.',
  deleted: 'הדירה נמחקה. אפשר לפתוח דירה חדשה או להצטרף לדירה קיימת.',
  closed: 'עזבת את הבית, והוא נמחק כי לא נשאר בו אף אחד עם חשבון.',
};

export const metadata = { title: 'הצטרפות לדירה או יצירת דירה' };

export default async function Join({ searchParams }) {
  const user = await requireUser();
  const me = (await api('/me')).data.me;
  const { code:explicit, error, mode, left } = await searchParams;
  if (me) redirect(error === 'delete_failed' ? '/settings?msg=delete_failed' : '/');
  const code=explicit||(!mode&&(await cookies()).get('domus-invite')?.value);
  const preview = code ? await api(`/households/preview?code=${encodeURIComponent(code)}`) : null;
  const view = code || mode === 'code' ? 'code' : mode === 'create' ? 'create' : 'choose';
  const back = <p className="center"><Link href="/join?mode=choose">חזרה לבחירה</Link></p>;

  return (
    <main id="main">
      <Brand />
      <Step n={2} />
      <p role="alert" className="error">{ERRORS[error] ?? (preview && !preview.ok ? ERRORS.bad_code : '')}</p>

      {view === 'choose' && (
        <>
          {Object.hasOwn(LEFT, left ?? '') && <p role="status" className="notice">{LEFT[left]}</p>}
          <h1>איפה גרים?</h1>
          <p>שלום {user.name}. כדי לנהל מטלות ולצבור נקודות יחד עם השותפים, יוצרים דירה או מצטרפים לדירה קיימת.</p>
          <section className="box" aria-labelledby="create">
            <h2 id="create">יוצרים דירה חדשה</h2>
            <p>פותחים בית חדש ומזמינים את השותפים להצטרף.</p>
            <Link className="button wide" href="/join?mode=create">יצירת דירה</Link>
          </section>
          <section className="box" aria-labelledby="join">
            <h2 id="join">מצטרפים לדירה קיימת</h2>
            <p>כבר יש לך דירה ב־Domus? ההצטרפות אליה קלה.</p>
            <Link className="button wide" href="/join?mode=code">הצטרפות לדירה</Link>
          </section>
          <form action={signOut}><button className="secondary wide">התנתקות</button></form>
          <DeleteAccount />
        </>
      )}

      {view === 'create' && (
        <>
          <h1>נותנים לבית שם</h1>
          <p>ככה השותפים יזהו אותו כשיצטרפו.</p>
          <form action={createHome} className="new box">
            <label>שם הדירה <input name="name" required maxLength={60} placeholder="למשל: דירת הרצל 12" /></label>
            <label>השם שלי <input name="memberName" required maxLength={40} defaultValue={user.name} /></label>
            <button>יצירת דירה</button>
          </form>
          {back}
        </>
      )}

      {view === 'code' && (
        <>
          <h1>מצטרפים לבית שלך</h1>
          <p>מזינים את קוד ההזמנה שקיבלת מאחד מחברי הדירה.</p>
          {preview?.ok ? (
            <form action={joinHome} className="new box">
              <p>הבית: <strong>{preview.data.household.name}</strong></p>
              <input type="hidden" name="code" value={code} />
              <fieldset>
                <legend>איזה שם בבית הוא שלך?</legend>
                {preview.data.free.map((m) => (
                  <label key={m.id} className="choice"><input type="radio" name="member" value={m.id} /> {m.name} (חשבון קיים בבית)</label>
                ))}
                <label className="choice"><input type="radio" name="member" value="new" defaultChecked /> שותף/ה חדש/ה</label>
              </fieldset>
              <label>איך לקרוא לך? (לשותף/ה חדש/ה) <input name="name" defaultValue={user.name} maxLength={40} /></label>
              <button>הצטרפות לדירה</button>
            </form>
          ) : (
            <form method="get" className="new box">
              <label>קוד הזמנה <input name="code" required autoComplete="off" dir="ltr" defaultValue={code ?? ''} /></label>
              <button>המשך</button>
            </form>
          )}
          {back}
        </>
      )}
    </main>
  );
}
