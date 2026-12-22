import { requireMe } from '../../lib/session.js';

const TABS = [
  ['/', 'בית', '🏠'],
  ['/board', 'לוח מטלות', '📋'],
  ['/tasks/new', 'מטלה חדשה', '＋', 'raised'],
  ['/points', 'נקודות', '⚡'],
  ['/settings', 'פרופיל', '👤'],
];

export default async function AppLayout({ children }) {
  const me = await requireMe();
  return (
    <>
      <header className="top"><span>{me.household_name}</span><span>שלום {me.name}</span></header>
      <main id="main">{children}</main>
      <nav className="tabs" aria-label="ניווט ראשי">
        {TABS.map(([href, label, icon, kind]) => (
          <a key={href} href={href} className={kind}><span aria-hidden="true">{icon}</span><span>{label}</span></a>
        ))}
      </nav>
    </>
  );
}
