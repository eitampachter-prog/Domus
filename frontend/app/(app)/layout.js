import Link from 'next/link';
import BackButton from '../BackButton.js';
import { requireMe } from '../../lib/session.js';
import { Brand } from '../brand.js';
import Tabs from './Tabs.js';
import { Avatar } from '../components.js';

export default async function AppLayout({ children }) {
  const me = await requireMe();
  return (
    <>
      <header className="appbar">
        <BackButton />
        <div className="appbar-title"><Brand /><span>{me.household_name}</span></div>
        <Link className="appbar-av" href="/settings" aria-label={`הפרופיל של ${me.name}`}><Avatar className="appbar-face" name={me.name} photo={me.avatar} /></Link>
      </header>
      <main id="main">{children}</main>
      <Tabs />
    </>
  );
}
