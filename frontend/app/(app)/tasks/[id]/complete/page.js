import { redirect } from 'next/navigation';
import { loadTask, taskTitle } from '../../../../../lib/task.js';
import CompleteFlow from './CompleteFlow.js';

export const dynamic = 'force-dynamic';

export const generateMetadata = ({ params }) => taskTitle(params, 'צילום הביצוע: ');

export default async function Complete({ params }) {
  const { id } = await params;
  const r = await loadTask(id);
  if (!r.ok) redirect('/board');
  const { task: t, me } = r.data;
  const allowed = t.claimed_by === me.id && (t.status === 'claimed' || (t.status === 'rejected' && !t.appealed));
  if (!allowed) redirect(`/tasks/${t.id}?msg=failed`);
  return (
    <>
      <h1>סיימתם? {t.title}</h1>
      <CompleteFlow task={{ id: t.id, title: t.title, category: t.category, points: t.points, beforePhotoId: t.before_photo_id, beforeAlt: t.before_alt }} />
    </>
  );
}
