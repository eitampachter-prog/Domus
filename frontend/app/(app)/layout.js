import { requireMe } from '../../lib/session.js';
import { Brand } from '../brand.js';
import Tabs from './Tabs.js';

export default async function AppLayout({ children }) {
  await requireMe();
  return (
    <>
      <header className="top"><Brand /></header>
      <main id="main">{children}</main>
      <Tabs />
    </>
  );
}
