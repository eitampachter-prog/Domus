'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  ['/', 'בית', 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10'],
  ['/board', 'לוח מטלות', 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h6'],
  ['/tasks/new', 'מטלה חדשה', 'M12 5v14M5 12h14'],
  ['/points', 'נקודות', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7l1.5 3.2 3.5.4-2.6 2.4.7 3.5-3.1-1.8-3.1 1.8.7-3.5L7 10.6l3.5-.4z'],
  ['/settings', 'פרופיל', 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1-4 4-6 8-6s7 2 8 6'],
];

export default function Tabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="ניווט ראשי">
      {TABS.map(([href, label, icon]) => (
        <Link key={href} href={href} className={href === '/tasks/new' ? 'raised' : undefined} aria-current={path === href ? 'page' : undefined}>
          <span aria-hidden="true"><svg viewBox="0 0 24 24"><path d={icon} /></svg></span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
