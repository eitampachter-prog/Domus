import Link from 'next/link';
import { api } from '../../../lib/api.js';
import { requireMe } from '../../../lib/session.js';
import { renameMe, rotateCode } from '../../actions.js';
import { signOut } from '../../auth/actions.js';
import { Flash } from '../../components.js';

export const dynamic = 'force-dynamic';

export default async function Settings({ searchParams }) {
  const me = await requireMe();
  const { msg } = await searchParams;
  const { data } = await api('/household');
  return (
    <>
      <h1>פרופיל והגדרות הבית</h1>
      <Flash code={msg} />
      <section aria-labelledby="prof">
        <h2 id="prof">הפרופיל שלי</h2>
        <form action={renameMe} className="new">
          <label>השם שלי <input name="name" defaultValue={me.name} required maxLength={40} /></label>
          <button>שמירה</button>
        </form>
      </section>
      <section aria-labelledby="home">
        <h2 id="home">{data.household.name}</h2>
        <p>קוד הזמנה לשותפים חדשים: <strong className="code" dir="ltr">{data.household.invite_code}</strong></p>
        {me.is_admin && <form action={rotateCode}><button className="secondary">החלפת קוד ההזמנה</button></form>}
        <h3>חברי הבית</h3>
        <ul>{data.members.map((m) => <li key={m.id}>{m.name}{m.is_admin ? ' (מנהל/ת הבית)' : ''}</li>)}</ul>
        <p><Link href="/activity">פעילות הבית</Link> · <Link href="/review">בדיקות ממתינות</Link></p>
      </section>
      <form action={signOut}><button className="secondary">התנתקות</button></form>
    </>
  );
}
