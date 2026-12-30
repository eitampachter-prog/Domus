import Providers from '../Providers.js';
import Perks from '../Perks.js';
import {features} from '../../../lib/features.js';
export const dynamic='force-dynamic';
import Link from 'next/link';
import { ONBOARDING } from '../../art.js';
import { Art, Brand, Step } from '../../brand.js';
import { signUp } from '../actions.js';
import AuthForm from '../AuthForm.js';

export const metadata = { title: 'יצירת חשבון' };

export default async function SignUpPage() {
  const flags = await features();
  return (
    <main id="main" className="auth">
      <Brand />
      <Step n={1} />
      <div className="auth-hero">
        <Art svg={ONBOARDING} width={200} />
        <h1>יוצרים חשבון ומתחילים</h1>
        <p>עם חשבון אפשר להצטרף לדירה, לנהל מטלות ולצבור נקודות יחד עם השותפים. הכול בלי כסף, רק נקודות.</p>
      </div>
      <div className="auth-card">
        <p>נשמור את השם, המייל והתמונות שיועלו, כדי לנהל את המטלות בדירה. את התמונות רואים השותפים, והן נשלחות לשירות בינה מלאכותית חיצוני. <Link href="/privacy">מה נשמר ומי רואה</Link></p>
        <Providers flags={flags} />
        {(flags.google || flags.apple) && <p className="divider"><span>או עם אימייל</span></p>}
        <AuthForm action={signUp} isSignUp />
      </div>
      <Perks />
      <div className="auth-switch">
        <p>כבר יש לך חשבון?</p>
        <Link className="button secondary wide" href="/auth/sign-in">להתחברות</Link>
      </div>
    </main>
  );
}
