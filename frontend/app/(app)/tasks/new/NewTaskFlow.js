'use client';

import { useEffect, useRef, useState } from 'react';
import { analyzePhoto, publishTask } from '../../../actions.js';
import { uploadError, uploadPhoto } from '../../../upload.js';
import { CATEGORIES, COMPLEXITY, LEVELS } from '../../../../lib/labels.js';

const POINTS = {
  cleaning: [10, 20, 35], shopping: [10, 15, 25], bills: [15, 20, 30], maintenance: [15, 25, 40], other: [10, 20, 30],
};
const ERRORS = {
  ai_unavailable: 'ניתוח ה־AI לא זמין כרגע. אפשר לנסות שוב.',
  too_far_from_suggestion: 'אפשר לשנות את המורכבות רמה אחת בלבד מההצעה.',
  photo_required: 'צריך תמונת Before.',
};

export default function NewTaskFlow() {
  const [step, setStep] = useState('photo'); // photo | analyzing | confirm
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState(null);
  const [ai, setAi] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('cleaning');
  const [complexity, setComplexity] = useState('medium');
  const [busy, setBusy] = useState(false);
  const heading = useRef(null);
  useEffect(() => heading.current?.focus(), [step]);

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setStep('analyzing');
    try {
      const up = await uploadPhoto(file);
      setPhoto(up);
      const r = await analyzePhoto(up.id);
      if (!r.ok) throw new Error(r.error);
      setAi(r);
      setCategory(r.category);
      setComplexity(r.complexity);
      setStep('confirm');
    } catch (err) {
      setError(ERRORS[err.message] ?? uploadError(err));
      setStep('photo');
    }
  }

  const options = ai ? LEVELS.filter((l) => Math.abs(LEVELS.indexOf(l) - LEVELS.indexOf(ai.complexity)) <= 1) : LEVELS;
  const points = POINTS[category][LEVELS.indexOf(complexity)];

  async function publish(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await publishTask({ title, category, complexity, photoId: photo.id });
    if (r.ok) { window.location.assign(`/tasks/${r.id}?msg=published`); return; }
    setBusy(false);
    setError(ERRORS[r.error] ?? 'הפרסום נכשל. נסו שוב.');
  }

  return (
    <div>
      <p role="alert" className="error">{error}</p>
      {step === 'photo' && (
        <section aria-labelledby="s1">
          <h2 id="s1" ref={heading} tabIndex={-1}>שלב 1: צילום Before</h2>
          <p>צלמו את המצב הקיים (או את המסמך או הצורך). ה־AI יציע סוג מטלה, מורכבות וניקוד, ואתם תאשרו.</p>
          <label className="button file">📷 צילום או בחירת תמונה
            <input type="file" accept="image/*" capture="environment" onChange={onFile} />
          </label>
          <p className="hint">אם המצלמה חסומה בדפדפן, אפשר לבחור תמונה מהגלריה.</p>
        </section>
      )}
      {step === 'analyzing' && (
        <section aria-labelledby="s2" aria-busy="true">
          <h2 id="s2" ref={heading} tabIndex={-1}>סורקים את התמונה…</h2>
          <p className="scan" role="status">ה־AI בודק מה צריך לעשות</p>
        </section>
      )}
      {step === 'confirm' && (
        <form onSubmit={publish} className="new">
          <h2 ref={heading} tabIndex={-1}>שלב 2: אישור ופרסום</h2>
          <img className="photo" src={photo.preview} alt="תמונת Before שצילמתם" />
          {ai.demo && <p className="notice">מצב הדגמה: ההצעה נוצרה בלי ניתוח אמיתי של התמונה. את הסוג והמורכבות כדאי לבדוק בעצמכם.</p>}
          <p>{ai.summary}{ai.area ? ` (אזור: ${ai.area})` : ''}</p>
          <label>שם המטלה <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} /></label>
          <label>קטגוריה
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>מורכבות (אפשר לשנות רמה אחת מהצעת ה־AI)
            <select value={complexity} onChange={(e) => setComplexity(e.target.value)}>
              {options.map((k) => <option key={k} value={k}>{COMPLEXITY[k]}</option>)}
            </select>
          </label>
          <p className="big" role="status">הניקוד: <strong>⚡ {points} נק׳</strong></p>
          <button disabled={busy}>{busy ? 'מפרסמים…' : 'פרסום ללוח'}</button>
        </form>
      )}
    </div>
  );
}
