import { notFound } from 'next/navigation';
import Link from 'next/link';
import { api } from '../../../../lib/api.js';
import { CATEGORIES, COMPLEXITY } from '../../../../lib/labels.js';
import Appeal from '../../../Appeal.js';
import { cancelTask, claimTask, releaseTask, reviewTask } from '../../../actions.js';
import { Events, Flash, Photo, Points, StatusChip } from '../../../components.js';

export const dynamic = 'force-dynamic';

function Act({ id, action, children, secondary, extra }) {
  return (
    <form action={action} className="inline">
      <input type="hidden" name="id" value={id} />
      {extra}
      <button className={secondary ? 'secondary' : undefined}>{children}</button>
    </form>
  );
}

export default async function TaskPage({ params, searchParams }) {
  const { id } = await params;
  const { msg } = await searchParams;
  const r = await api(`/tasks/${/^\d{1,9}$/.test(id) ? id : 0}`);
  if (!r.ok) notFound();
  const { task: t, events, me, selfClaim } = r.data;
  const mine = t.claimed_by === me.id;
  const publisher = t.published_by === me.id;
  // The arbiter decides a dispute. With no arbiter, anyone but the person who did the chore may.
  const canDecide = !mine && (t.arbiter_id ? t.arbiter_id === me.id : true);

  // Someone else claimed it between opening the task and pressing the button.
  if (msg === 'taken' && t.claimed_by && !mine) {
    return (
      <div className="center">
        <div className="hero-icon" aria-hidden="true">👥</div>
        <h1>המטלה הזו כבר נתפסה!</h1>
        <p>נראה שאחד השותפים כבר לקח את המטלה הזו. אפשר לבחור מטלה אחרת מלוח המטלות.</p>
        <div className="box">
          <div className="row"><strong>{t.title}</strong><Points value={t.points} /></div>
          <div className="row"><span>{t.claimed_by_name}</span><StatusChip status={t.status} /></div>
        </div>
        <Link className="button wide" href="/board">בחירת מטלה אחרת</Link>
        <p><Link href="/">חזרה לבית</Link></p>
      </div>
    );
  }

  return (
    <>
      <h1>{t.title}</h1>
      <Flash code={msg} />
      <p>{CATEGORIES[t.category]}{t.area ? ` · ${t.area}` : ''} · מורכבות {COMPLEXITY[t.complexity]} · <Points value={t.points} /></p>
      <p><StatusChip status={t.status} />{t.claimed_by_name ? ` · ${t.claimed_by_name}` : ''} · פורסם ע״י {t.published_by_name}</p>
      {t.verdict_note && <p className="notice">{t.verdict_note}</p>}

      {t.appealed && <section className="appeal">
        <h2>ערעור על הביצוע</h2>
        <p>{events.findLast(e => e.type === 'appealed')?.note || 'לא צורף נימוק לערעור.'}</p>
      </section>}
      <div className="photos compare">
        <figure><Photo id={t.before_photo_id} alt="תמונת לפני הביצוע" /><figcaption>לפני הביצוע</figcaption></figure>
        <figure><Photo id={t.after_photo_id} alt="תמונת אחרי הביצוע" />{t.after_photo_id && <figcaption>אחרי הביצוע</figcaption>}</figure>
      </div>

      <div className="actions">
        {t.status === 'open' && (!publisher || selfClaim) && <Act id={t.id} action={claimTask}>לקחת משימה</Act>}
        {t.status === 'open' && publisher && selfClaim && <p className="notice">מצב בדיקה (סביבת dev): אפשר לקחת מטלה שפרסמתם בעצמכם. בגרסה האמיתית שותף אחר לוקח אותה.</p>}
        {t.status === 'open' && publisher && !selfClaim && <p>שותף אחר בבית צריך לקחת את המטלה. אפשר להזמין אותו עם קוד ההזמנה במסך ההגדרות.</p>}
        {['open', 'claimed'].includes(t.status) && publisher && <Act id={t.id} action={cancelTask} secondary>ביטול המטלה</Act>}
        {t.status === 'claimed' && mine && <a className="button" href={`/tasks/${t.id}/complete`}>סיימתי, לצילום התוצאה</a>}
        {t.status === 'rejected' && mine && !t.appealed && (
          <>
            <a className="button" href={`/tasks/${t.id}/complete`}>הגשה חוזרת</a>
            <Appeal id={t.id} />
          </>
        )}
        {['claimed', 'rejected'].includes(t.status) && mine && <Act id={t.id} action={releaseTask} secondary>להחזיר ללוח</Act>}
        {t.status === 'needs_review' && canDecide && (
          <form action={reviewTask} className="decision proof">
            <h2>האם המטלה הושלמה?</h2>
            <p>אישור יזכה את {t.claimed_by_name} ב־{t.points} נקודות.</p>
            <input type="hidden" name="id" value={t.id} />
            {t.arbiter_id && <p>נבחרת לבורר במחלוקת בין {t.published_by_name} ל{t.claimed_by_name}. אפשר להסתכל בשתי התמונות ולהכריע.</p>}
            <label htmlFor="note">נימוק קצר (לא חובה, יופיע במטלה)</label>
            <textarea id="note" name="note" maxLength={200} />
            <div className="actions">
              <button name="decision" value="approve">אישור הביצוע</button>
              <button name="decision" value="reject" className="secondary">דחיית הביצוע</button>
            </div>
          </form>
        )}
        {t.status === 'needs_review' && !canDecide && (
          <p>
            {t.arbiter_id
              ? `ההכרעה אצל ${t.arbiter_name}, שותף שלא מעורב במחלוקת.`
              : 'המטלה ממתינה לבדיקה של שותף אחר.'}
          </p>
        )}
      </div>

      <h2>היסטוריה</h2>
      <Events events={events.map((e) => ({ ...e, task_title: null }))} />
    </>
  );
}
