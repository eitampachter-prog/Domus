import Pilot from '../../Pilot.js';
import Link from 'next/link';
import { api } from '../../../lib/api.js';
import { requireMe, requireUser } from '../../../lib/session.js';
import { deleteHome, leaveHome, renameMe, rotateCode } from '../../actions.js';
import { signOut } from '../../auth/actions.js';
import { Avatar, Flash } from '../../components.js';
import DeleteAccount from '../../DeleteAccount.js';
import PictureSetting from '../../PictureSetting.js';
import InviteLink from '../../InviteLink.js';
import { AwayChip, AwaySettings } from '../../Away.js';
import { features } from '../../../lib/features.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'פרופיל והגדרות הבית' };

export default async function Settings({ searchParams }) {
  const pilot=await api('/pilot');
  const me = await requireMe();
  const user = await requireUser();
  const { msg } = await searchParams;
  const { invites } = await features();
  const [{ data }, dash, ach] = await Promise.all([api('/household'), api('/dashboard'), api('/achievements')]);
  const balance = dash.data.members.find((m) => m.id === me.id)?.balance ?? 0;
  const next = ach.ok ? ach.data.next : null;
  const last = data.members.length === 1;
  return (
    <>
      <h1 className="sr">פרופיל והגדרות הבית</h1>
      <Flash code={msg} />
      {pilot.ok&&<Pilot data={pilot.data}/> }
      <section aria-labelledby="prof" className="box">
        <div className="who">
          <Avatar name={me.name} photo={me.avatar} />
          <div><h2 id="prof">{me.name}</h2><p dir="ltr">{user.email}</p></div>
        </div>
        <PictureSetting target="me" current={me.avatar} what="תמונת פרופיל" />
        <details>
          <summary className="button soft">עריכת פרופיל</summary>
          <form action={renameMe} className="new">
            <label>השם שלי <input name="name" defaultValue={me.name} required maxLength={40} /></label>
            <button>שמירה</button>
          </form>
        </details>
      </section>
      {pilot.ok && pilot.data.options.vacation && <AwaySettings until={data.away[me.id]} />}
      <section aria-labelledby="home" className="box">
        <div className="who">
          <Avatar name={data.household.name} photo={data.household.photo} />
          <div><h2 id="home">{data.household.name}</h2><p>{data.members.length} שותפים בדירה</p></div>
        </div>
        <PictureSetting target="household" current={data.household.photo} what="תמונת דירה" />
        <ul className="people">
          {data.members.map((m) => (
            <li key={m.id} className="pill">
              <Avatar className="av soft" name={m.name} photo={m.avatar} />
              {m.name}{m.id === me.id ? ' (אני)' : ''}{m.is_admin ? ' · מנהל/ת הבית' : ''}
              <AwayChip until={data.away[m.id]} />
            </li>
          ))}
        </ul>
        <p>קוד הזמנה לשותפים חדשים: <strong className="code" dir="ltr">{data.household.invite_code}</strong></p>
        {invites && <InviteLink code={data.household.invite_code} />}
        {me.is_admin && <details className="confirm">
          <summary>החלפת קוד ההזמנה</summary>
          <form action={rotateCode}>
            <p>הקוד הנוכחי והקישורים שכבר שלחת יפסיקו לעבוד.</p>
            <button className="soft">כן, להחליף את הקוד</button>
          </form>
        </details>}
      </section>
      <section aria-labelledby="pts" className="box row amber">
        <div><h2 id="pts">יתרת הנקודות שלי</h2><p className="total">{balance} נק׳</p></div>
        <Link className="button secondary" href="/points">לפירוט הנקודות</Link>
      </section>
      {ach.ok && (
        <section aria-labelledby="ach" className="box">
          <h2 id="ach">ההישגים שלי</h2>
          {ach.data.count === 0 ? (
            <p>ההישג הראשון מחכה לך. הוא יופיע כאן אחרי שמטלה תאושר.</p>
          ) : (
            <p>הושלמו {ach.data.count} מטלות בהשתתפות שלך.</p>
          )}
          {ach.data.earned.length > 0 && (
            <ul className="achievements">
              {ach.data.earned.map((a) => (
                <li key={a.id}><strong>{a.title}</strong> · {a.text}</li>
              ))}
            </ul>
          )}
          {next && (
            <p>{next.title}: {next.remaining === 1 ? 'עוד מטלה אחת' : `עוד ${next.remaining} מטלות`}.</p>
          )}
        </section>
      )}
      <nav aria-label="עוד בדירה" className="box menu">
        <Link href="/guide"><span>מדריך הבית</span><span aria-hidden="true">‹</span></Link>
        <Link href="/activity"><span>פעילות הדירה</span><span aria-hidden="true">‹</span></Link>
        <Link href="/review"><span>בדיקות ממתינות</span><span aria-hidden="true">‹</span></Link>
        <Link href="/accessibility"><span>הצהרת נגישות</span><span aria-hidden="true">‹</span></Link>
        <Link href="/privacy"><span>פרטיות</span><span aria-hidden="true">‹</span></Link>
      </nav>
      <form action={signOut}><button className="secondary wide">התנתקות</button></form>
      <section aria-labelledby="leave" className="box">
        <h2 id="leave">עזיבה ומחיקה</h2>
        <details className="confirm">
          <summary>עזיבת הבית</summary>
          <form action={leaveHome}>
            {last ? <p>אין בבית שותפים נוספים, ולכן כל הבית יימחק: המטלות, התמונות והנקודות. אי אפשר לשחזר אותו.</p> : <>
              <p>הבית ימשיך בלעדיך. מטלות שלקחת יחזרו ללוח, והשם, התמונות והנקודות שלך יישארו בהיסטוריה של הבית. כדי להסיר גם אותם, יש לבחור במחיקת החשבון.</p>
              <p>בחזרה בעתיד מתחילים מאפס. אם אין בבית עוד מישהו עם חשבון, כל הבית יימחק.</p></>}
            <button className="secondary">כן, לעזוב את הבית</button>
          </form>
        </details>
        {me.is_admin && <details className="confirm">
          <summary>מחיקת הדירה</summary>
          <form action={deleteHome}>
            <p>הדירה תימחק לכל השותפים: המטלות, התמונות, הנקודות והמדריך. החשבונות עצמם לא יימחקו.</p>
            <p><strong>בטוחים? אי אפשר לשחזר את הדירה.</strong></p>
            <button className="secondary">כן, למחוק את הדירה</button>
          </form>
        </details>}
        <DeleteAccount home last={last} />
      </section>
    </>
  );
}
