'use client';

import Icon from '../icons.js';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  ['/', 'בית', 'home'],
  ['/board', 'לוח מטלות', 'board'],
  ['/tasks/new', 'מטלה חדשה', 'camera'],
  ['/points', 'נקודות', 'star'],
  ['/settings', 'פרופיל', 'user'],
];

export default function Tabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="ניווט ראשי">
      {TABS.map(([href, label, icon]) => (
        <Link key={href} href={href} className={href === '/tasks/new' ? 'raised' : undefined} aria-current={path === href ? 'page' : undefined}>
          <span aria-hidden="true"><Icon name={icon} /></span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
