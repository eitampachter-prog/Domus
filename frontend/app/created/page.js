import Icon from '../icons.js';
import Link from 'next/link';
import { api } from '../../lib/api.js';
import { requireMe } from '../../lib/session.js';
import { Brand, Step } from '../brand.js';

export const dynamic = 'force-dynamic';

export default async function Created() {
  const me = await requireMe();
  const { data } = await api('/household');
  return (
    <main id="main" className="center">
      <Brand />
      <Step n={2} />
      <div className="hero-icon" aria-hidden="true"><Icon name="check" /></div>
      <h1>הדירה נוצרה בהצלחה!</h1>
      <p><strong>{me.household_name}</strong> מוכנה. עכשיו מזמינים את השותפים.</p>
      <div className="box">
        <p>קוד ההזמנה שלכם</p>
        <p className="invite" dir="ltr">{data.household.invite_code}</p>
      </div>
      <Link className="button wide" href="/">כניסה למסך הבית</Link>
    </main>
  );
}
