import Providers from '../Providers.js';
import {features} from '../../../lib/features.js';
export const dynamic='force-dynamic';
import Link from 'next/link';
import { Brand } from '../../brand.js';
import { signIn } from '../actions.js';
import AuthForm from '../AuthForm.js';

export default async function SignInPage() {
  return (
    <main id="main">
      <Brand />
      <h1>התחברות ל־Domus</h1>
      <Providers flags={await features()} />
      <div className="box"><AuthForm action={signIn} /></div>
      <p className="center">אין לכם חשבון? <Link className="touch-link" href="/auth/sign-up">הרשמה עם אימייל</Link></p>
      <p className="center"><Link className="touch-link" href="/welcome">מה זה Domus?</Link></p>
    </main>
  );
}
