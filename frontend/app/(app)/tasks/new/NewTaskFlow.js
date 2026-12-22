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
  retake_required: 'התמונה לא הייתה ברורה מספיק. צלמו אותה מחדש.',
};

const AMOUNT = { few: 'מעט', some: 'בינונית', many: 'הרבה' };
const TIPS = ['צלמו באור טוב, בלי לכוון אל מקור אור', 'התקרבו עד שרואים בבירור מה צריך לעשות', 'כללו בפריים את כל האזור הרלוונטי'];

export default function NewTaskFlow() {
  // photo | analyzing | upload_failed | retake | confirm
  const [step, setStep] = useState('photo');
  const [error, setError] = useState('');
  const [failure, setFailure] = useState(''); // message shown on the upload_failed screen
  const [retakeReason, setRetakeReason] = useState('');
  const [retakeDemo, setRetakeDemo] = useState(false);
  const [photo, setPhoto] = useState(null); // { id, preview } once uploaded
  const [ai, setAi] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('cleaning');
  const [complexity, setComplexity] = useState('medium');
  const [busy, setBusy] = useState(false);
  const file = useRef(null); // the chosen file, kept so a failed step can be retried without choosing again
  const heading = useRef(null);
  useEffect(() => heading.current?.focus(), [step]);

  // Uploads the file (unless it is already uploaded), then asks the AI about it.
  async function scan(uploaded) {
    setError('');
    setStep('analyzing');
    let up = uploaded;
    try {
      up = up ?? (await uploadPhoto(file.current));
      setPhoto(up);
    } catch (err) {
      setFailure(uploadError(err));
      setStep('upload_failed');
      return;
    }
    try {
      const r = await analyzePhoto(up.id);
      if (!r.ok) throw new Error(r.error);
      if (r.retake) { setRetakeReason(r.reason); setRetakeDemo(r.demo !== false); setStep('retake'); return; }
      setAi(r);
      setTitle(r.title ?? '');
      setCategory(r.category);
      setComplexity(r.complexity);
      setStep('confirm');
    } catch (err) {
      setFailure(ERRORS[err.message] ?? 'הסריקה נכשלה. אפשר לנסות שוב.');
      setStep('upload_failed');
    }
  }

  function onFile(e) {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    file.current = chosen;
    setPhoto(null); // a new file means a new upload
    scan(null);
  }

  const picker = (label, secondary) => (
    <label className={`button file${secondary ? ' secondary' : ''}`}>{label}
      <input type="file" accept="image/*" capture="environment" onChange={onFile} />
    </label>
  );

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
          <ul className="tips">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
          {picker('📷 צילום או בחירת תמונה')}
          <p className="hint">אם המצלמה חסומה בדפדפן, אפשר לבחור תמונה מהגלריה.</p>
        </section>
      )}
      {step === 'upload_failed' && (
        <section aria-labelledby="s3">
          <h2 id="s3" ref={heading} tabIndex={-1}>⚠️ התמונה לא הגיעה לסריקה</h2>
          <p role="alert">{failure}</p>
          <p>התמונה שבחרתם נשמרה כאן, ואפשר לנסות שוב בלי לצלם מחדש.</p>
          <div className="actions">
            <button type="button" onClick={() => scan(photo)}>נסו שוב</button>
            {picker('בחירת תמונה אחרת', true)}
          </div>
        </section>
      )}
      {step === 'retake' && (
        <section aria-labelledby="s4">
          <h2 id="s4" ref={heading} tabIndex={-1}>🔄 צריך תמונה נוספת</h2>
          {photo && <img className="photo" src={photo.preview} alt="התמונה שצולמה ולא הייתה ברורה מספיק" />}
          <p role="status">{retakeReason}</p>
          {retakeDemo && <p className="hint">הבדיקה הזו היא הדגמה: היא מסתמכת על גודל התמונה ולא על תוכנה.</p>}
          <ul className="tips">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
          {picker('📷 צילום מחדש')}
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
          {ai.amount && <p>כמות שזוהתה: <strong>{AMOUNT[ai.amount]}</strong>, ולכן המורכבות המוצעת היא {COMPLEXITY[ai.complexity]}.</p>}
          <label>שם המטלה (הצעת ה־AI, אפשר לערוך) <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} /></label>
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
