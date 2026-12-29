import { CONTACT_EMAIL } from '../../lib/contact.js';
import { signOut } from '../auth/actions.js';
export const metadata = { title: 'הגישה הושהתה' };

export default function Suspended() {
  return <main id="main"><h1>הגישה הושהתה</h1><p>המטלות והנקודות נשמרו. לבירור, או לבקשה למחוק את החשבון, אפשר לכתוב לצוות Domus: <a href={`mailto:${CONTACT_EMAIL}`}><bdi>{CONTACT_EMAIL}</bdi></a></p>
    <form action={signOut}><button>התנתקות</button></form></main>;
}
