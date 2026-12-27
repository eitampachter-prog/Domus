import Link from 'next/link';
import { api } from '../lib/api.js';

// Tips from the house guide for the room of a chore. The chore still works without them.
export async function RoomTips({ area }) {
  if (!area) return null;
  const { ok, data } = await api(`/guide?area=${encodeURIComponent(area)}`);
  if (!ok || !data.tips.length) return null;
  return (
    <section className="box tip" aria-labelledby="tips-title">
      <h2 id="tips-title">טוב לדעת · {area}</h2>
      <ul>
        {data.tips.map((t) => <li key={t.id}><strong>{t.title}</strong><p className="tip-body">{t.body}</p></li>)}
      </ul>
      <Link href="/guide">למדריך הבית</Link>
    </section>
  );
}
