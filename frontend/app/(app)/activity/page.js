import { api } from '../../../lib/api.js';
import { Events, Points } from '../../components.js';

export const dynamic = 'force-dynamic';

export default async function Activity() {
  const { data } = await api('/activity');
  return (
    <>
      <h1>פעילות הבית</h1>
      <p>כל אחד תורם בדרך שלו. כאן רואים מה קרה בבית, בלי שיפוטיות.</p>
      <h2>תרומה מצטברת</h2>
      <ul className="balances">
        {data.members.map((m) => (
          <li key={m.id}><span>{m.name}</span><span>{m.completed} מטלות הושלמו</span><Points value={m.balance} /></li>
        ))}
      </ul>
      <h2>מה קרה לאחרונה</h2>
      <Events events={data.events} />
    </>
  );
}
