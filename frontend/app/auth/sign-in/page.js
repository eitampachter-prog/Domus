import Link from 'next/link';
import { signIn } from '../actions.js';
import AuthForm from '../AuthForm.js';

export default function SignInPage() {
  return (
    <main id="main">
      <h1>התחברות ל־Domus</h1>
      <AuthForm action={signIn} />
      <p>אין לכם חשבון? <Link href="/auth/sign-up">להרשמה</Link></p>
    </main>
  );
}
