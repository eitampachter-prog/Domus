import { signOut } from '../auth/actions.js';
export const metadata = { title: 'הגישה הושהתה' };

export default function Suspended() {
  return <main id="main"><h1>הגישה הושהתה</h1><p>אפשר לפנות לצוות Domus לבירור. המטלות והנקודות נשמרו.</p>
    <form action={signOut}><button>התנתקות</button></form></main>;
}
