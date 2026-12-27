import { requireMe } from '../../lib/session.js';
import { Brand } from '../brand.js';
import Tabs from './Tabs.js';
import BackButton from '../BackButton.js';

export default async function AppLayout({ children }) {
  await requireMe();
  return (
    <>
      <header className="top"><BackButton /><Brand /></header>
      <main id="main">{children}</main>
      <Tabs />
    </>
  );
}
