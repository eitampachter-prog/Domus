'use client';

import { useActionState, useState } from 'react';

export default function AuthForm({ action, isSignUp = false }) {
  const [state, submit, pending] = useActionState(action, {});
  const [show, setShow] = useState(false);
  const password = (name, label, autoComplete) => (
    <label>{label}
      <input name={name} type={show ? 'text' : 'password'} required minLength={isSignUp ? 8 : undefined}
        autoComplete={autoComplete} dir="ltr" />
    </label>
  );
  return (
    <form action={submit} className="new">
      {isSignUp && (
        <label>שם מלא
          <input name="name" required maxLength={40} autoComplete="name" defaultValue={state.name} />
        </label>
      )}
      <label>כתובת דוא&quot;ל
        <input name="email" type="email" required autoComplete="email" dir="ltr" defaultValue={state.email} />
      </label>
      {password('password', `סיסמה${isSignUp ? ' (לפחות 8 תווים)' : ''}`, isSignUp ? 'new-password' : 'current-password')}
      {isSignUp && password('confirm', 'אימות סיסמה', 'new-password')}
      <label className="choice"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> הצגת הסיסמה</label>
      <p role="alert" className="error">{state.error ?? ''}</p>
      <button disabled={pending}>{pending ? 'רגע…' : isSignUp ? 'יצירת חשבון' : 'התחברות'}</button>
    </form>
  );
}
