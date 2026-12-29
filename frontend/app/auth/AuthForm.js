'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';

export default function AuthForm({ action, isSignUp = false }) {
  const [state, submit, pending] = useActionState(action, {});
  const [show, setShow] = useState(false);
  // The error is one line for the whole form, so every field points to it.
  const described = state.error ? 'auth-error' : undefined;
  const password = (name, label, autoComplete) => (
    <label>{label}
      <input name={name} type={show ? 'text' : 'password'} required minLength={isSignUp ? 8 : undefined}
        autoComplete={autoComplete} dir="ltr" aria-describedby={described} />
    </label>
  );
  return (
    <form action={submit} className="new" onSubmit={(e) => { if (pending) e.preventDefault(); }}>
      {isSignUp && (
        <label>שם מלא
          <input name="name" required maxLength={40} autoComplete="name" defaultValue={state.name} aria-describedby={described} />
        </label>
      )}
      <label>כתובת דוא&quot;ל
        <input name="email" type="email" required autoComplete="email" dir="ltr" defaultValue={state.email} aria-describedby={described} />
      </label>
      {password('password', `סיסמה${isSignUp ? ' (לפחות 8 תווים)' : ''}`, isSignUp ? 'new-password' : 'current-password')}
      {isSignUp && password('confirm', 'אימות סיסמה', 'new-password')}
      {!isSignUp && <Link className="touch-link" href="/auth/forgot-password">שכחתי סיסמה</Link>}
      <label className="choice"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> הצגת הסיסמה</label>
      <p id="auth-error" role="alert" className="error">{state.error ?? ''}</p>
      <button aria-disabled={pending}>{pending ? 'רגע…' : isSignUp ? 'יצירת חשבון' : 'התחברות'}</button>
    </form>
  );
}
