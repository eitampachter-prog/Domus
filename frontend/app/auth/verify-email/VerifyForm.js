'use client';

import { useActionState } from 'react';

export default function VerifyForm({ action }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="new">
      <label>קוד אימות מהמייל
        <input name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" required maxLength={8} />
      </label>
      <p role="alert" className="error">{state.error ?? ''}</p>
      <button disabled={pending}>{pending ? 'רגע…' : 'אימות'}</button>
    </form>
  );
}
