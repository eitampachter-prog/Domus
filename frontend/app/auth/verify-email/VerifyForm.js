'use client';

import { useActionState } from 'react';

export default function VerifyForm({ action }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="new" onSubmit={(e) => { if (pending) e.preventDefault(); }}>
      <label>קוד אימות מהמייל
        <input name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" required maxLength={8}
          aria-describedby={state.error ? 'code-error' : undefined} />
      </label>
      <p id="code-error" role="alert" className="error">{state.error ?? ''}</p>
      <button aria-disabled={pending}>{pending ? 'רגע…' : 'אימות'}</button>
    </form>
  );
}
