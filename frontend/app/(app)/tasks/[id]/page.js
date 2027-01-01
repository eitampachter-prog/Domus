import Icon from '../../../icons.js';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { loadTask, taskTitle } from '../../../../lib/task.js';
import { when, photoAlt, CATEGORIES, COMPLEXITY, proofOf } from '../../../../lib/labels.js';
import Appeal from '../../../Appeal.js';
import Dispute from '../../../Dispute.js';
import { voteTask, shareTask, joinTask, leaveTask, cancelTask, claimTask, releaseTask, reviewTask, deletePhoto, addNote } from '../../../actions.js';
import { CategoryTile, Events, Flash, Photo, Points, StatusChip } from '../../../components.js';
import { RoomTips } from '../../../RoomTips.js';
import { AwayBanner } from '../../../Away.js';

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

// A deleted photo cannot be restored, so the button is one step away from the first press.
function DeletePhoto({ taskId, photoId, what }) {
  return (
    <details className="confirm">
      <summary>מחיקת {what}</summary>
      <form action={deletePhoto}>
        <input type="hidden" name="id" value={taskId} />
        <input type="hidden" name="photoId" value={photoId} />
        <p>התמונה תימחק לכל השותפים, ואי אפשר לשחזר אותה.</p>
        <button className="secondary">כן, למחוק את {what}</button>
      </form>
    </details>
  );
}

export const generateMetadata = ({ params }) => taskTitle(params);

export default async function TaskPage({ params, searchParams }) {
  const { id } = await params;
  const { msg } = await searchParams;
  const r = await loadTask(id);
  if (r.status >= 500) throw new Error('backend unavailable');
  if (!r.ok) notFound();
  const { task: t, events, me, selfClaim, away, ownPhotoIds = [] } = r.data;
  const notes = events.filter((e) => e.type === 'note');
  const mine = t.claimed_by === me.id;
  const publisher = t.published_by === me.id;
  // A photo can be deleted by whoever uploaded it, once the chore is closed.
  const closed = ['completed', 'cancelled'].includes(t.status);
  const canDelete = (photoId) => closed && Boolean(photoId) && ownPhotoIds.includes(photoId);
  // The arbiter decides a dispute. With no arbiter, anyone but the person who did the chore may.
  const helping = t.helpers?.includes(me.id);
  const participants = [t.claimed_by_name, ...(t.helper_names ?? [])];
  const canDecide = !mine && !helping && t.disputed_by !== me.id && (t.arbiter_id ? t.arbiter_id === me.id : true);

  // Someone else claimed it between opening the task and pressing the button.
  if (msg === 'taken' && t.claimed_by && !mine) {
    return (
      <div className="center">
        <div className="hero-icon" aria-hidden="true"><Icon name="users" /></div>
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
      {t.before_photo_id && !t.after_photo_id && <div className="hero-photo"><Photo id={t.before_photo_id} alt={photoAlt('תמונת לפני הביצוע', t.before_alt)} /></div>}
      <p className="kicker">{CATEGORIES[t.category]}{t.area ? ` · ${t.area}` : ''} · מורכבות {COMPLEXITY[t.complexity]}</p>
      <h1>{t.title}</h1>
      <Flash code={msg} />
      <div className="box tint-butter points-card">
        <CategoryTile category={t.category} />
        <Points value={t.points} />
      </div>
      <p><StatusChip status={t.status} />{t.claimed_by_name ? ` · ${t.claimed_by_name}` : ''} · פורסם ע״י {t.published_by_name}</p>
      {t.due_on && <p>תאריך יעד {t.due_on.split('-').reverse().join('/')}</p>}
      {t.repeat_days && <p>חזרה אחרי {t.repeat_days === 1 ? 'יום אחד' : `${t.repeat_days} ימים`} מההשלמה</p>}
      {t.scheduled && <p className="notice">תיפתח ב־{when(t.available_at)}. ביטול יעצור את החזרה.</p>}
      {t.status === 'open' && !t.scheduled && <details className="box">
        <summary>איך נקבע הניקוד? · {t.vote_count} הצבעות</summary>
        <p>הבסיס הוא {t.original_points} נק׳. {t.demand_bonus ? 'כל 3 ימי המתנה מוסיפים 5% מהבסיס, עד 20%. בכל חזרה נצברים עד 7 ימים מהסבב הקודם. לקיחה תוך פחות מיום מפחיתה 7 ימים מהצבירה לסבב הבא.' : 'תוספת הביקוש כבויה למטלה הזו.'}
          משתי הצבעות ומעלה ממוצע הקולות משנה את הניקוד בעד 10% מהבסיס. התקרה הכוללת היא 120%. הניקוד ננעל בלקיחה.</p>
        {t.demand_bonus && <p>תוספת ביקוש {t.bonus_pct}% · {t.prior_wait_days} ימי המתנה מסבבים קודמים. הניקוד מעוגל לנקודות שלמות.</p>}
        {!publisher && r.data.flags.votes && <form action={voteTask}>
          <input type="hidden" name="id" value={t.id} />
          <p id="vote-title">מה שווי המטלה לדעתך? אפשר לשנות הצבעה.</p>
          <div className="actions" role="group" aria-labelledby="vote-title">{['פחות','כמו הבסיס','יותר'].map((label,i) =>
            <button key={label} className="secondary" name="vote" value={i-1}>{label}</button>)}</div>
        </form>}
      </details>}
      {participants.length > 1 && <section className="box">
        <h2>חלוקת הניקוד</h2>
        {participants.map((name,i) => <p key={i}>{name} · {Math.floor(t.points/participants.length) + Number(i < t.points%participants.length)} נק׳</p>)}
        <p>האחריות להגשת התמונה אצל {t.claimed_by_name}.</p>
      </section>}
      {t.status === 'claimed' && <div className="actions">
        {mine && r.data.flags.sharing && <Act id={t.id} action={shareTask} secondary
          extra={<input type="hidden" name="sharing" value={String(!t.sharing)} />}>
          {t.sharing ? 'סגירת ההצטרפות' : 'פתיחה לשותפים וחלוקת הניקוד'}
        </Act>}
        {helping && <Act id={t.id} action={leaveTask} secondary>עזיבת הביצוע המשותף</Act>}
        {!mine && !publisher && !helping && r.data.flags.sharing && t.sharing && participants.length < t.points &&
          <Act id={t.id} action={joinTask}>הצטרפות וחלוקת הניקוד</Act>}
      </div>}
      {t.verdict_note && <p className="notice">{t.verdict_note}</p>}

      {t.appealed && <section className="appeal">
        <h2>ערעור על הביצוע</h2>
        <p>{events.findLast(e => e.type === 'appealed')?.note || 'לא צורף נימוק לערעור.'}</p>
      </section>}
      {['open', 'claimed', 'rejected'].includes(t.status) && <RoomTips area={t.area} />}
      {/* Until there is an after photo the before photo is the hero above, so only its delete button belongs here. */}
      {!t.after_photo_id && canDelete(t.before_photo_id) && <DeletePhoto taskId={t.id} photoId={t.before_photo_id} what="תמונת לפני" />}
      {t.after_photo_id && <div className="photos compare">
        <figure><Photo id={t.before_photo_id} alt={photoAlt('תמונת לפני הביצוע', t.before_alt)} />{t.before_photo_id && <figcaption>לפני הביצוע</figcaption>}
          {canDelete(t.before_photo_id) && <DeletePhoto taskId={t.id} photoId={t.before_photo_id} what="תמונת לפני" />}</figure>
        <figure><Photo id={t.after_photo_id} alt={photoAlt('תמונת אחרי הביצוע', t.after_alt)} /><figcaption>אחרי הביצוע</figcaption>
          {canDelete(t.after_photo_id) && <DeletePhoto taskId={t.id} photoId={t.after_photo_id} what="תמונת אחרי" />}</figure>
      </div>}
      {closed && ownPhotoIds.length > 0 && <p>אפשר למחוק את התמונות שהעלית. הנקודות וההיסטוריה של המטלה נשארות.</p>}

      {r.data.canDispute && <Dispute id={t.id} title={t.title} />}

      <div className="actions">
        {away && t.status === 'open' && <AwayBanner />}
        {!away && t.status === 'open' && !t.scheduled && (!publisher || selfClaim) && <div className="sticky"><Act id={t.id} action={claimTask}>לקחת משימה</Act></div>}
        {t.status === 'open' && !t.scheduled && publisher && selfClaim && <p className="notice">מצב בדיקה (סביבת פיתוח): אפשר לקחת מטלה שפרסמת בעצמך. בגרסה האמיתית שותף אחר לוקח אותה.</p>}
        {t.status === 'open' && !t.scheduled && publisher && !selfClaim && <p>שותף אחר בבית צריך לקחת את המטלה. אפשר להזמין אותו עם קוד ההזמנה במסך ההגדרות.</p>}
        {((['open', 'claimed'].includes(t.status) && publisher) || (t.status === 'open' && t.publisher_left)) && <Act id={t.id} action={cancelTask} secondary>ביטול המטלה</Act>}
        {t.status === 'claimed' && mine && <div className="sticky"><a className="button" href={`/tasks/${t.id}/complete`}>סיימתי, ל{proofOf(t).button}</a></div>}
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
            <p>סך הניקוד שיחולק באישור הביצוע הוא {t.points} נקודות.</p>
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

      {!!r.data.submissions?.length && <details className="box">
        <summary>תמונות והגשות קודמות ({r.data.submissions.length})</summary>
        {r.data.submissions.map((item,i) => <figure key={i}>
          <Photo id={item.photo_id} alt={photoAlt(`תוצאת הביצוע של ${item.name}`, item.alt)} />
          <figcaption>{item.name} · {when(item.created_at)} · {({approved:'אושר',rejected:'נדחה',retake:'צילום חוזר',uncertain:'הועבר לבדיקה'})[item.outcome]} · {item.note}</figcaption>
        </figure>)}
      </details>}
      <section className="box" aria-labelledby="notes-title">
        <h2 id="notes-title">הערות על המטלה</h2>
        {notes.length ? <ul>{notes.map((n, i) => <li key={i}><strong>{n.member_name ?? 'שותף'}</strong> · {when(n.created_at)}<br />{n.note}</li>)}</ul>
          : <p>עדיין אין הערות. הערה קצרה יכולה לחסוך שאלה מיותרת.</p>}
        <form action={addNote}>
          <input type="hidden" name="id" value={t.id} />
          <label htmlFor="task-note">הערה חדשה (עד 280 תווים)</label>
          <textarea id="task-note" name="note" maxLength={280} required />
          <div className="actions"><button>שמירת הערה</button></div>
        </form>
      </section>
      <h2>היסטוריה</h2>
      <Events events={events.filter((e) => e.type !== 'note').map((e) => ({ ...e, task_title: null }))} />
    </>
  );
}
