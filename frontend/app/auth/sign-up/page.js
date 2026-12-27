import Providers from '../Providers.js';
import {features} from '../../../lib/features.js';
export const dynamic='force-dynamic';
import Link from 'next/link';
import { Brand, Step } from '../../brand.js';
import { signUp } from '../actions.js';
import AuthForm from '../AuthForm.js';

export default async function SignUpPage() {
  return (
    <main id="main">
      <Brand />
      <Step n={1} />
      <h1>יוצרים חשבון ומתחילים</h1>
      <p>עם חשבון אפשר להצטרף לדירה, לנהל מטלות ולצבור נקודות יחד עם השותפים.</p>
      <Providers flags={await features()} />
      <div className="box"><AuthForm action={signUp} isSignUp /></div>
      <p className="center">כבר יש לכם חשבון? <Link className="touch-link" href="/auth/sign-in">להתחברות</Link></p>
    </main>
  );
}
