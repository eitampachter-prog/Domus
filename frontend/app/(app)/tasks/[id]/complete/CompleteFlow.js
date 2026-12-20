'use client';

import { useEffect, useRef, useState } from 'react';
import { appealTask, submitAfter } from '../../../../actions.js';
import { uploadError, uploadPhoto } from '../../../../upload.js';

export default function CompleteFlow({ task }) {
  const [state, setState] = useState({ step: 'photo' }); // photo | checking | result
  const [error, setError] = useState('');
  const heading = useRef(null);
  useEffect(() => heading.current?.focus(), [state.step, state.result?.verdict]);

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setState({ step: 'checking' });
    try {
      const up = await uploadPhoto(file);
      const r = await submitAfter(task.id, up.id);
      if (!r.ok) throw new Error(r.error);
      setState({ step: 'result', result: r, preview: up.preview });
    } catch (err) {
      setError(err.message === 'ai_unavailable' ? 'האימות לא זמין כרגע. התמונה לא נשלחה לבדיקה, אפשר לנסות שוב.'
        : err.message === 'not_allowed' ? 'אי אפשר להגיש את המטלה כרגע. ייתכן שמישהו כבר טיפל בה.' : uploadError(err));
      setState({ step: 'photo' });
    }
  }

  const { step, result } = state;
  const picker = (label) => (
    <label className="button file">{label}<input type="file" accept="image/*" capture="environment" onChange={onFile} /></label>
  );

  return (
    <div>
      <p role="alert" className="error">{error}</p>
      {step === 'photo' && (
        <section aria-labelledby="c1">
          <h2 id="c1" ref={heading} tabIndex={-1}>צילום After</h2>
          <p>צלמו את המצב אחרי הביצוע (או קבלה, או אישור תשלום).</p>
          {picker('📷 צילום או בחירת תמונה')}
        </section>
      )}
      {step === 'checking' && (
        <section aria-busy="true">
          <h2 ref={heading} tabIndex={-1}>בודקים…</h2>
          <p className="scan" role="status">מעלים את התמונה ובודקים אותה</p>
        </section>
      )}
      {step === 'result' && (
        <section aria-labelledby="c3" className={`result ${result.verdict}`}>
          {result.demo && <p className="notice">מצב הדגמה: האימות לא בדק את תוכן התמונות.</p>}
          {result.verdict === 'approved' && (
            <>
              <h2 id="c3" ref={heading} tabIndex={-1}><span className="confetti" aria-hidden="true">🎉</span> אומת! +{task.points} נק׳</h2>
              <p>{result.reason}</p>
              <a className="button" href="/points">למאזן הנקודות</a>
            </>
          )}
          {result.verdict === 'retake' && (
            <>
              <h2 id="c3" ref={heading} tabIndex={-1}>צריך תמונה נוספת</h2>
              <p>{result.reason}</p>
              <button onClick={() => setState({ step: 'photo' })}>צילום מחדש</button>
            </>
          )}
          {result.verdict === 'rejected' && (
            <>
              <h2 id="c3" ref={heading} tabIndex={-1}>הביצוע לא אושר הפעם</h2>
              <p>{result.reason}</p>
              <div className="actions">
                <button onClick={() => setState({ step: 'photo' })}>הגשה חוזרת</button>
                <form action={appealTask} className="inline">
                  <input type="hidden" name="id" value={task.id} />
                  <button className="secondary">ערעור: בדיקה אנושית</button>
                </form>
              </div>
            </>
          )}
          {result.verdict === 'uncertain' && (
            <>
              <h2 id="c3" ref={heading} tabIndex={-1}>עוברים לבדיקה אנושית</h2>
              <p>לא היה אפשר להכריע לבד. שותף אחר יבדוק, והנקודות ייזקפו אם יאשר.</p>
              <a className="button" href={`/tasks/${task.id}`}>לפרטי המטלה</a>
            </>
          )}
        </section>
      )}
    </div>
  );
}
