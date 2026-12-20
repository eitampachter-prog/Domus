import { notFound } from 'next/navigation';
import { api } from '../../../../lib/api.js';
import { CATEGORIES, COMPLEXITY } from '../../../../lib/labels.js';
import { appealTask, cancelTask, claimTask, releaseTask, reviewTask } from '../../../actions.js';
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
  const { task: t, events, me } = r.data;
  const mine = t.claimed_by === me.id;
  const publisher = t.published_by === me.id;

  return (
    <>
      <h1>{t.title}</h1>
      <Flash code={msg} />
      <p>{CATEGORIES[t.category]}{t.area ? ` · ${t.area}` : ''} · מורכבות {COMPLEXITY[t.complexity]} · <Points value={t.points} /></p>
      <p><StatusChip status={t.status} />{t.claimed_by_name ? ` · ${t.claimed_by_name}` : ''} · פורסם ע״י {t.published_by_name}</p>
      {t.verdict_note && <p className="notice">{t.verdict_note}</p>}

      <div className="photos">
        <figure><Photo id={t.before_photo_id} alt="תמונת Before" /><figcaption>Before</figcaption></figure>
        <figure><Photo id={t.after_photo_id} alt="תמונת After" />{t.after_photo_id && <figcaption>After</figcaption>}</figure>
      </div>

      <div className="actions">
        {t.status === 'open' && !publisher && <Act id={t.id} action={claimTask}>לקחת משימה</Act>}
        {['open', 'claimed'].includes(t.status) && publisher && <Act id={t.id} action={cancelTask} secondary>ביטול המטלה</Act>}
        {t.status === 'claimed' && mine && <a className="button" href={`/tasks/${t.id}/complete`}>סיימתי: תמונת After</a>}
        {t.status === 'rejected' && mine && !t.appealed && (
          <>
            <a className="button" href={`/tasks/${t.id}/complete`}>הגשה חוזרת</a>
            <Act id={t.id} action={appealTask} secondary>ערעור: בדיקה אנושית</Act>
          </>
        )}
        {['claimed', 'rejected'].includes(t.status) && mine && <Act id={t.id} action={releaseTask} secondary>להחזיר ללוח</Act>}
        {t.status === 'needs_review' && !mine && (
          <>
            <Act id={t.id} action={reviewTask} extra={<input type="hidden" name="decision" value="approve" />}>אישור הביצוע</Act>
            <Act id={t.id} action={reviewTask} secondary extra={<input type="hidden" name="decision" value="reject" />}>לא לאשר</Act>
          </>
        )}
        {t.status === 'needs_review' && mine && <p>המטלה ממתינה לבדיקה של שותף אחר.</p>}
      </div>

      <h2>היסטוריה</h2>
      <Events events={events.map((e) => ({ ...e, task_title: null }))} />
    </>
  );
}
