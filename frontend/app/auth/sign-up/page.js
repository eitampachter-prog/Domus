import Link from 'next/link';
import { signUp } from '../actions.js';
import AuthForm from '../AuthForm.js';

export default function SignUpPage() {
  return (
    <main id="main">
      <h1>הרשמה ל־Domus</h1>
      <AuthForm action={signUp} isSignUp />
      <p>כבר יש לכם חשבון? <Link href="/auth/sign-in">להתחברות</Link></p>
    </main>
  );
}
