import { redirect } from 'next/navigation';
import { api } from '../../../../../lib/api.js';
import CompleteFlow from './CompleteFlow.js';

export const dynamic = 'force-dynamic';

export default async function Complete({ params }) {
  const { id } = await params;
  const r = await api(`/tasks/${/^\d{1,9}$/.test(id) ? id : 0}`);
  if (!r.ok) redirect('/board');
  const { task: t, me } = r.data;
  const allowed = t.claimed_by === me.id && (t.status === 'claimed' || (t.status === 'rejected' && !t.appealed));
  if (!allowed) redirect(`/tasks/${t.id}?msg=failed`);
  return (
    <>
      <h1>סיימתם? {t.title}</h1>
      <CompleteFlow task={{ id: t.id, points: t.points, beforePhotoId: t.before_photo_id }} />
    </>
  );
}
