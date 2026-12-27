import Providers from '../Providers.js';
import {features} from '../../../lib/features.js';
export const dynamic='force-dynamic';
import Link from 'next/link';
import { Brand } from '../../brand.js';
import { signIn } from '../actions.js';
import AuthForm from '../AuthForm.js';

// What the provider flow reports when it sends the person back here.
const PROVIDER_ERRORS = {
  account_not_linked: "כבר יש חשבון עם כתובת המייל הזאת שנפתח עם סיסמה. אפשר להתחבר עם אימייל וסיסמה, או להיכנס עם Google דרך חשבון אחר.",
};

export default async function SignInPage({ searchParams }) {
  const { error } = await searchParams;
  const message = PROVIDER_ERRORS[error] ?? (error ? "הכניסה דרך הספק לא הושלמה. אפשר לנסות שוב או להתחבר עם סיסמה." : "");
  return (
    <main id="main">
      <Brand />
      <h1>התחברות ל־Domus</h1>
      {message && <p role="alert" className="error">{message}</p>}
      <Providers flags={await features()} />
      <div className="box"><AuthForm action={signIn} /></div>
      <p className="center">אין לכם חשבון? <Link className="touch-link" href="/auth/sign-up">הרשמה עם אימייל</Link></p>
      <p className="center"><Link className="touch-link" href="/welcome">מה זה Domus?</Link></p>
    </main>
  );
}
