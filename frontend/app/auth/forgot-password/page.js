import { cookies } from 'next/headers';
import Link from 'next/link';
import { Brand } from '../../brand.js';
import { requestResetCode, resetPassword, restartReset } from '../actions.js';
import { EmailForm, ResetForm } from './ForgotForms.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'שחזור סיסמה' };

export default async function ForgotPasswordPage({ searchParams }) {
  const email = (await cookies()).get('domus-reset')?.value;
  const { sent } = await searchParams;
  return (
    <main id="main" className="auth">
      <Brand />
      <h1>שכחת את הסיסמה?</h1>
      {email ? (
        <>
          <p>אם יש חשבון עם הכתובת <strong dir="ltr">{email}</strong>, שלחנו אליה קוד כניסה. מזינים אותו כאן ובוחרים סיסמה חדשה.</p>
          {sent === 'again' && <p role="status" className="notice">ביקשנו קוד חדש. הקוד האחרון הוא התקף.</p>}
          {sent === 'failed' && <p role="alert" className="error">לא הצלחנו לשלוח קוד חדש. אפשר לנסות שוב בעוד רגע.</p>}
          <div className="auth-card"><ResetForm action={resetPassword} /></div>
          <form action={requestResetCode}>
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="again" value="1" />
            <button className="secondary wide">שליחת קוד חדש</button>
          </form>
          <p className="center">לא מצאת? כדאי לבדוק גם בתיקיית הספאם.</p>
          <form action={restartReset} className="center"><button className="secondary">כתובת אחרת</button></form>
        </>
      ) : (
        <>
          <p>כותבים את כתובת המייל שאיתה נרשמת, ונשלח אליה קוד כניסה.</p>
          <div className="auth-card"><EmailForm action={requestResetCode} /></div>
        </>
      )}
      <p className="center"><Link className="touch-link" href="/auth/sign-in">חזרה להתחברות</Link></p>
    </main>
  );
}
