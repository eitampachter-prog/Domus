import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '../../brand.js';
import { resendCode, verifyEmail } from '../actions.js';
import VerifyForm from './VerifyForm.js';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'אימות כתובת המייל' };

export default async function VerifyEmailPage({ searchParams }) {
  const email = (await cookies()).get('domus-verify')?.value;
  if (!email) redirect('/auth/sign-in');
  const { resend } = await searchParams;
  return (
    <main id="main">
      <Brand />
      <h1>אימות כתובת המייל</h1>
      <p>שלחנו קוד אימות אל <strong dir="ltr">{email}</strong>. מזינים אותו כאן כדי להמשיך.</p>
      {resend === 'sent' && <p role="status" className="notice">קוד חדש נשלח. הקוד האחרון הוא התקף.</p>}
      {resend === 'failed' && <p role="alert" className="error">לא הצלחנו לשלוח קוד חדש. אפשר לנסות שוב בעוד רגע.</p>}
      <div className="box"><VerifyForm action={verifyEmail} /></div>
      <form action={resendCode}><button className="secondary wide">שליחת קוד חדש</button></form>
      <p className="center">לא מצאת? כדאי לבדוק גם בתיקיית הספאם.</p>
      <p className="center"><Link className="touch-link" href="/auth/sign-in">חזרה להתחברות</Link></p>
    </main>
  );
}
