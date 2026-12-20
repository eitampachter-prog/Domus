'use client';

import { useActionState } from 'react';

export default function AuthForm({ action, isSignUp = false }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="new">
      {isSignUp && (
        <label>שם
          <input name="name" required maxLength={40} autoComplete="given-name" defaultValue={state.name} />
        </label>
      )}
      <label>אימייל
        <input name="email" type="email" required autoComplete="email" dir="ltr" defaultValue={state.email} />
      </label>
      <label>סיסמה{isSignUp ? ' (לפחות 8 תווים)' : ''}
        <input name="password" type="password" required minLength={isSignUp ? 8 : undefined}
          autoComplete={isSignUp ? 'new-password' : 'current-password'} dir="ltr" />
      </label>
      <p role="alert" className="error">{state.error ?? ''}</p>
      <button disabled={pending}>{pending ? 'רגע…' : isSignUp ? 'הרשמה' : 'התחברות'}</button>
    </form>
  );
}
