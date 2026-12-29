import Link from 'next/link';
import { api } from '../../../lib/api.js';
import { areasFor, byArea, ideasLeft } from '../../../lib/guide.js';
import { when } from '../../../lib/labels.js';
import { deleteTip, saveTip } from '../../actions.js';
import { Empty, Flash } from '../../components.js';

export const dynamic = 'force-dynamic';

function TipForm({ tip = {}, children }) {
  return (
    <form action={saveTip} className="new">
      {tip.id && <input type="hidden" name="id" value={tip.id} />}
      <label>על מה הטיפ? <input name="title" defaultValue={tip.title} required maxLength={60} /></label>
      <label>מה כדאי לדעת? <textarea name="body" defaultValue={tip.body} required maxLength={500} /></label>
      <label>חדר או אזור (לא חובה) <input name="area" list="areas" defaultValue={tip.area ?? ''} maxLength={40} /></label>
      <button>{children}</button>
    </form>
  );
}

export const metadata = { title: 'מדריך הבית' };

export default async function Guide({ searchParams }) {
  const { msg, idea } = await searchParams;
  const { ok, data } = await api('/guide');
  if (!ok) return (
    <>
      <h1>מדריך הבית</h1>
      <p role="alert" className="notice">לא הצלחנו לטעון את המדריך. אפשר לנסות שוב בעוד רגע.</p>
    </>
  );
  const ideas = ideasLeft(data.tips);
  const chosen = ideas.includes(idea) ? idea : undefined;
  return (
    <>
      <h1>מדריך הבית</h1>
      <p>כל מה שטוב לדעת על הדירה, במקום אחד. טיפ עם חדר יופיע גם בתוך המטלות של אותו חדר.</p>
      <Flash code={msg} />
      {/* The key opens and refills the form when an idea link changes. */}
      <details key={chosen ?? 'new'} id="add" className="box" open={Boolean(chosen)}>
        <summary className="button">הוספת טיפ</summary>
        <TipForm tip={{ title: chosen }}>שמירת הטיפ</TipForm>
        <p className="hint">כל השותפים בבית רואים את המדריך. עדיף לא לשמור כאן סיסמאות וקודי כניסה.</p>
      </details>
      <datalist id="areas">{areasFor(data.tips).map((a) => <option key={a} value={a} />)}</datalist>
      {ideas.length > 0 && (
        <nav aria-labelledby="ideas">
          <h2 id="ideas">רעיונות לטיפים</h2>
          <ul className="ideas">
            {ideas.map((i) => <li key={i}><Link href={`/guide?idea=${encodeURIComponent(i)}#add`}>{i}</Link></li>)}
          </ul>
        </nav>
      )}
      {!data.tips.length && (
        <Empty title="המדריך עוד ריק">
          <p>טיפ אחד קצר יכול לחסוך לשותפים חיפוש ארוך.</p>
        </Empty>
      )}
      {byArea(data.tips).map(({ area, title, items }) => (
        <section key={area ?? ''} aria-label={title}>
          <h2>{title}</h2>
          <ul className="cards">
            {items.map((t) => (
              <li key={t.id} className="card tip">
                <h3>{t.title}</h3>
                <p className="tip-body">{t.body}</p>
                <p className="hint">עודכן ע״י {t.updated_by_name} · {when(t.updated_at)}</p>
                <details>
                  <summary aria-label={`עריכה או מחיקה: ${t.title}`}>עריכה או מחיקה</summary>
                  <TipForm tip={t}>שמירת השינויים</TipForm>
                  <details>
                    <summary aria-label={`מחיקת הטיפ: ${t.title}`}>מחיקת הטיפ</summary>
                    <form action={deleteTip}>
                      <input type="hidden" name="id" value={t.id} />
                      <p>הטיפ יימחק לכל השותפים, ואי אפשר לשחזר אותו.</p>
                      <button className="secondary">כן, למחוק</button>
                    </form>
                  </details>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
