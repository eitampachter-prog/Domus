'use client';

import { useActionState, useState } from 'react';

export function EmailForm({ action }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="new" onSubmit={(e) => { if (pending) e.preventDefault(); }}>
      <label>כתובת דוא&quot;ל
        <input name="email" type="email" required autoComplete="email" dir="ltr" defaultValue={state.email}
          aria-describedby={state.error ? 'forgot-error' : undefined} />
      </label>
      <p id="forgot-error" role="alert" className="error">{state.error ?? ''}</p>
      <button aria-disabled={pending}>{pending ? 'רגע…' : 'שליחת קוד'}</button>
    </form>
  );
}

export function ResetForm({ action }) {
  const [state, submit, pending] = useActionState(action, {});
  const [show, setShow] = useState(false);
  const described = state.error ? 'reset-error' : undefined;
  const password = (name, label) => (
    <label>{label}
      <input name={name} type={show ? 'text' : 'password'} required minLength={8}
        autoComplete="new-password" dir="ltr" aria-describedby={described} />
    </label>
  );
  return (
    <form action={submit} className="new" onSubmit={(e) => { if (pending) e.preventDefault(); }}>
      <label>קוד כניסה מהמייל
        <input name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" required maxLength={8}
          defaultValue={state.code} aria-describedby={described} />
      </label>
      {password('password', 'סיסמה חדשה (לפחות 8 תווים)')}
      {password('confirm', 'אימות הסיסמה החדשה')}
      <label className="choice"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> הצגת הסיסמה</label>
      <p id="reset-error" role="alert" className="error">{state.error ?? ''}</p>
      <button aria-disabled={pending}>{pending ? 'רגע…' : 'שמירה וכניסה'}</button>
    </form>
  );
}
