import Providers from '../Providers.js';
import Perks from '../Perks.js';
import {features} from '../../../lib/features.js';
export const dynamic='force-dynamic';
import Link from 'next/link';
import { ONBOARDING } from '../../art.js';
import { Art, Brand } from '../../brand.js';
import { signIn } from '../actions.js';
import AuthForm from '../AuthForm.js';

// What the provider flow reports when it sends the person back here.
const PROVIDER_ERRORS = {
  account_not_linked: "כבר יש חשבון עם כתובת המייל הזאת שנפתח עם סיסמה. אפשר להתחבר עם אימייל וסיסמה, או להיכנס עם Google דרך חשבון אחר.",
};

export const metadata = { title: 'התחברות' };

export default async function SignInPage({ searchParams }) {
  const { error, verified, reset, deleted } = await searchParams;
  const message = PROVIDER_ERRORS[error] ?? (error ? "הכניסה דרך הספק לא הושלמה. אפשר לנסות שוב או להתחבר עם סיסמה." : "");
  const flags = await features();
  return (
    <main id="main" className="auth">
      <Brand />
      <div className="auth-hero">
        <Art svg={ONBOARDING} width={240} />
        <h1>שמחים לראות אותך</h1>
        <p>נכנסים, רואים מה מחכה בדירה, ואוספים נקודות על כל מה שעשית.</p>
      </div>
      {verified && <p role="status" className="notice">המייל אומת. אפשר להתחבר.</p>}
      {reset && <p role="status" className="notice">הסיסמה הוחלפה. אפשר להתחבר.</p>}
      {deleted && <p role="status" className="notice">המידע שלך נמחק מהאפליקציה. את פרטי ההתחברות, השם והמייל, הצוות ימחק בנפרד. אם תהיה כניסה חוזרת והצטרפות לבית, החשבון יישאר.</p>}
      {message && <p role="alert" className="error">{message}</p>}
      <div className="auth-card">
        <Providers flags={flags} />
        {(flags.google || flags.apple) && <p className="divider"><span>או עם אימייל</span></p>}
        <AuthForm action={signIn} />
        {(flags.google || flags.apple) && <p>כניסה ראשונה דרך ספק חיצוני פותחת חשבון. <Link href="/privacy">מה נשמר ומי רואה</Link></p>}
      </div>
      <Perks />
      <div className="auth-switch">
        <p>עוד אין לך חשבון?</p>
        <Link className="button secondary wide" href="/auth/sign-up">יוצרים חשבון בכמה שניות</Link>
      </div>
      <p className="center"><Link className="touch-link" href="/welcome">מה זה Domus?</Link></p>
    </main>
  );
}
