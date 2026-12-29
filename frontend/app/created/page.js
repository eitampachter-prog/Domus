import Icon from '../icons.js';
import Link from 'next/link';
import { api } from '../../lib/api.js';
import { requireMe } from '../../lib/session.js';
import { Brand, Step } from '../brand.js';
import InviteLink from '../InviteLink.js';
import { features } from '../../lib/features.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'הדירה נוצרה' };

export default async function Created() {
  const me = await requireMe();
  const { data } = await api('/household');
  const { invites } = await features();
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
      {invites && <InviteLink code={data.household.invite_code} />}
      <Link className="button secondary wide" href="/">כניסה למסך הבית</Link>
    </main>
  );
}
