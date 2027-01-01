'use client';

import Icon from '../../../icons.js';
import { useEffect, useRef, useState } from 'react';
import HouseLoader from '../../../HouseLoader.js';
import PhotoPicker from '../../../PhotoPicker.js';
import { analyzePhoto, publishTask } from '../../../actions.js';
import { uploadError, uploadPhoto } from '../../../upload.js';
import { CATEGORIES, COMPLEXITY, LEVELS } from '../../../../lib/labels.js';

const POINTS = {
  cleaning: [10, 20, 35], shopping: [10, 15, 25], bills: [15, 20, 30], maintenance: [15, 25, 40], other: [10, 20, 30],
};
const ERRORS = {
  budget:'מגבלת התקציב פעילה. אפשר לפרסם מתבנית.',
  photo_used: 'כבר פורסמה מטלה עם התמונה הזו. יש לבדוק את הלוח לפני ניסיון נוסף.',
  ai_unavailable: 'ניתוח הבינה המלאכותית לא זמין כרגע. אפשר לנסות שוב.',
  too_far_from_suggestion: 'אפשר לשנות את המורכבות רמה אחת בלבד מההצעה.',
  photo_required: 'צריך תמונה מלפני הביצוע.',
  away: 'מצב החופשה פעיל. כדי לפרסם מטלה צריך קודם לסיים אותו.',
  ai_paused: 'נשלחו כמה תמונות שלא קשורות למטלות, ולכן הסריקה בהפסקה קצרה. אפשר לנסות שוב בעוד שעה, או לפרסם מתבנית אם היא זמינה.',
  not_a_chore: 'לא זיהינו בתמונה מטלת בית. יש לצלם את מה שצריך לעשות.',
  retake_required: 'התמונה לא הייתה ברורה מספיק. יש לצלם אותה מחדש.',
  request_key_conflict: 'פרטי הפרסום השתנו במהלך הניסיון. בדקו את לוח המטלות לפני פתיחת טופס חדש.',
};

const AMOUNT = { few: 'מעט', some: 'בינונית', many: 'הרבה' };
const TIPS = ['כדאי לצלם באור טוב, בלי לכוון אל מקור אור', 'כדאי להתקרב עד שרואים בבירור מה צריך לעשות', 'כדאי לכלול בפריים את כל האזור הרלוונטי'];

export default function NewTaskFlow({flags}) {
  // photo | nophoto | analyzing | upload_failed | retake | confirm
  const [duplicate, setDuplicate] = useState(null);
  const [step, setStep] = useState('photo');
  const [error, setError] = useState('');
  const [failure, setFailure] = useState(''); // message shown on the upload_failed screen
  const [repicked, setRepicked] = useState(false); // another photo is waiting on the upload_failed screen
  const [retakeReason, setRetakeReason] = useState('');
  const [unrelated, setUnrelated] = useState(false);
  const [retakeDemo, setRetakeDemo] = useState(false);
  const [photo, setPhoto] = useState(null); // { id, preview } once uploaded
  const [ai, setAi] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('cleaning');
  const [complexity, setComplexity] = useState('medium');
  const [busy, setBusy] = useState(false);
  const publishing = useRef(false);
  const publishAttempt = useRef(null);
  const file = useRef(null); // the chosen file, kept so a failed step can be retried without choosing again
  const heading = useRef(null);
  useEffect(() => heading.current?.focus(), [step]);
  useEffect(() => () => {
    if (photo?.preview) URL.revokeObjectURL(photo.preview);
  }, [photo]);

  // Uploads the file (unless it is already uploaded), then asks the AI about it.
  async function scan(uploaded) {
    setError('');
    setRepicked(false);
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
      if (r.retake) { setRetakeReason(r.reason); setUnrelated(r.unrelated === true); setRetakeDemo(r.demo !== false); setStep('retake'); return; }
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

  function onFile(chosen) {
    file.current = chosen;
    setPhoto(null);
    scan(null);
  }

  const picker = (label, onPreview) => <PhotoPicker label={label} onChoose={onFile} onPreview={onPreview} />;

  const options = ai ? LEVELS.filter((l) => Math.abs(LEVELS.indexOf(l) - LEVELS.indexOf(ai.complexity)) <= 1) : LEVELS;
  const points = POINTS[category][LEVELS.indexOf(complexity)];

  async function publish(e) {
    e.preventDefault();
    if (busy || publishing.current) return;
    const form = new FormData(e.currentTarget);
    const input = { title, category, complexity, ...(step === 'nophoto' ? { noPhoto: true } : { photoId: photo.id, photoAlt: form.get('alt') }),
      dueOn: form.get('due'), repeatDays: Number(form.get('repeat')),
      confirmDuplicate: form.has('confirm') ? duplicate : null };
    if (input.noPhoto) {
      // A duplicate confirmation continues the same attempt. Changed task details start a new one.
      const signature = JSON.stringify([title.trim(), category, complexity, input.dueOn || null, input.repeatDays]);
      if (publishAttempt.current?.signature !== signature) {
        publishAttempt.current = { signature, key: crypto.randomUUID() };
        input.confirmDuplicate = null;
      }
      input.requestKey = publishAttempt.current.key;
    }
    publishing.current = true;
    setBusy(true);
    setError('');
    let r;
    try {
      r = await publishTask(input);
    } catch {
      setError(input.noPhoto
        ? 'לא התקבל אישור פרסום. אפשר לנסות שוב עם אותם פרטים.'
        : 'ייתכן שהמטלה פורסמה. בדקו אם היא מופיעה בלוח המטלות לפני ניסיון נוסף.');
      setBusy(false);
      return;
    } finally {
      publishing.current = false;
    }
    setDuplicate(r.duplicate ?? null);
    if (r.duplicate) { setBusy(false); return; }
    if (r.error === 'invalid_schedule') { setBusy(false); setError('יש לבחור תאריך תקין מהיום והלאה'); return; }
    if (r.ok) { window.location.assign(`/tasks/${r.id}?msg=published`); return; }
    setBusy(false);
    setError(ERRORS[r.error] ?? 'הפרסום נכשל. אפשר לנסות שוב.');
  }

  return (
    <div>
      <p role="alert" className="error">{error}</p>
      {step === 'photo' && (
        <section aria-labelledby="s1">
          <h2 id="s1" ref={heading} tabIndex={-1}>שלב 1: צילום לפני הביצוע</h2>
          <p>יש לצלם את המצב הקיים (או את המסמך או הצורך). הבינה המלאכותית תציע סוג מטלה, מורכבות וניקוד, והאישור הסופי שלך. היא מיועדת לתמונות של מטלות בית בלבד.</p>
          <ul className="tips">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
          {picker('צילום במצלמה')}
          <p>מטלה שאין מה לצלם, כמו קניות או תשלום חשבון?</p>
          <button type="button" className="secondary" onClick={() => { setError(''); setStep('nophoto'); }}>פרסום בלי תמונה</button>
        </section>
      )}
      {step === 'nophoto' && (
        <form onSubmit={publish} className="new">
          <h2 ref={heading} tabIndex={-1}>פרסום בלי תמונה</h2>
          <p className="notice">בלי תמונה אין הערכה של הבינה המלאכותית, ולכן את הרמה בוחרים ידנית. אחרי הביצוע, שותף אחר בודק את ההגשה (למשל תמונת קבלה).</p>
          <label>שם המטלה <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} placeholder="למשל: קניות שבועיות בסופר" /></label>
          <label>קטגוריה
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>מורכבות
            <select value={complexity} onChange={(e) => setComplexity(e.target.value)}>
              {LEVELS.map((k) => <option key={k} value={k}>{COMPLEXITY[k]}</option>)}
            </select>
          </label>
          {flags.deadlines&&<label>תאריך יעד (רשות)<input type="date" name="due" /></label>}
          {flags.recurrence&&<label>חזרה לאחר השלמה<select name="repeat">
            <option value="0">חד־פעמית</option>
            {[1,7,14,30].map(d => <option key={d} value={d}>{d === 1 ? 'אחרי יום' : `אחרי ${d} ימים`}</option>)}
          </select></label>}
          {duplicate && <div className="notice" role="alert">
            <a href={`/tasks/${duplicate}`} target="_blank" rel="noreferrer">כבר יש מטלה עם אותה כותרת. לצפייה במטלה (נפתח בלשונית חדשה)</a>
            <label><input required type="checkbox" name="confirm" /> זו מטלה נוספת</label>
          </div>}
          <p className="big" role="status">ניקוד בסיסי: <strong><Icon name="bolt" /> {points} נק׳</strong></p>
          <button aria-disabled={busy}>{busy ? 'מפרסמים…' : 'פרסום ללוח'}</button>
          <button type="button" className="secondary" onClick={() => { setError(''); setStep('photo'); }}>חזרה לצילום</button>
        </form>
      )}
      {step === 'upload_failed' && (
        <section aria-labelledby="s3">
          <h2 id="s3" ref={heading} tabIndex={-1}>{repicked ? 'נבחרה תמונה חדשה' : <><Icon name="warning" /> התמונה לא הגיעה לסריקה</>}</h2>
          {!repicked && <p role="alert">{failure}</p>}
          {!repicked && <p>התמונה שבחרת נשמרה כאן, ואפשר לנסות שוב בלי לצלם מחדש.</p>}
          <div className="actions">
            {!repicked && <button type="button" onClick={() => scan(photo)}>ניסיון נוסף</button>}
            {picker('צילום תמונה אחרת', setRepicked)}
          </div>
        </section>
      )}
      {step === 'retake' && (
        <section aria-labelledby="s4">
          <h2 id="s4" ref={heading} tabIndex={-1}><Icon name="retry" /> {unrelated ? 'צריך תמונה של מטלה' : 'צריך תמונה נוספת'}</h2>
          {photo && <img className="photo" src={photo.preview} alt={unrelated ? 'התמונה שנשלחה, ולא זוהתה בה מטלת בית' : 'התמונה שצולמה ולא הייתה ברורה מספיק'} />}
          <p role="status">{retakeReason}</p>
          {unrelated && <p className="hint">הבינה המלאכותית ב־Domus מיועדת למטלות הבית בלבד. אם זו כן מטלה, כדאי לנסות לצלם קרוב יותר או מזווית אחרת.</p>}
          {retakeDemo && <p className="hint">הבדיקה הזו היא הדגמה: היא מסתמכת על גודל התמונה ולא על תוכנה.</p>}
          <ul className="tips">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
          {picker(<><Icon name="camera" /> צילום מחדש</>)}
        </section>
      )}
      {step === 'analyzing' && (
        <section aria-labelledby="s2" aria-busy="true">
          <h2 id="s2" ref={heading} tabIndex={-1}>סורקים את התמונה…</h2>
          <div className="scan">
            <HouseLoader />
            <p role="status">הבינה המלאכותית בודקת מה צריך לעשות</p>
          </div>
        </section>
      )}
      {step === 'confirm' && (
        <form onSubmit={publish} className="new">
          <h2 ref={heading} tabIndex={-1}>שלב 2: אישור ופרסום</h2>
          <img className="photo" src={photo.preview} alt="התמונה שצילמת לפני הביצוע" />
          <label>מה רואים בתמונה? (לא חובה)<input name="alt" maxLength={200} aria-describedby="alt-hint" placeholder="למשל: כיור מלא בכלים" /></label>
          <p id="alt-hint" className="hint">התיאור יוקרא לשותפים שמשתמשים בקורא מסך.</p>
          {ai.demo && <p className="notice">מצב הדגמה: ההצעה נוצרה בלי ניתוח אמיתי של התמונה. את הסוג והמורכבות כדאי לבדוק בעצמך.</p>}
          <p>{ai.summary}{ai.area ? ` (אזור: ${ai.area})` : ''}</p>
          {ai.amount && <p>כמות שזוהתה: <strong>{AMOUNT[ai.amount]}</strong>, ולכן המורכבות המוצעת היא {COMPLEXITY[ai.complexity]}.</p>}
          <label>שם המטלה (הצעת הבינה המלאכותית, אפשר לערוך) <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} /></label>
          <label>קטגוריה
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>מורכבות (אפשר לשנות רמה אחת מהצעת הבינה המלאכותית)
            <select value={complexity} onChange={(e) => setComplexity(e.target.value)}>
              {options.map((k) => <option key={k} value={k}>{COMPLEXITY[k]}</option>)}
            </select>
          </label>
          {flags.deadlines&&<label>תאריך יעד (רשות)<input type="date" name="due" /></label>}
          {flags.recurrence&&<label>חזרה לאחר השלמה<select name="repeat">
            <option value="0">חד־פעמית</option>
            {[1,7,14,30].map(d => <option key={d} value={d}>{d === 1 ? 'אחרי יום' : `אחרי ${d} ימים`}</option>)}
          </select></label>}
          {duplicate && <div className="notice" role="alert">
            <a href={`/tasks/${duplicate}`} target="_blank" rel="noreferrer">כבר יש מטלה עם אותה כותרת או תמונה. לצפייה במטלה (נפתח בלשונית חדשה)</a>
            <label><input required type="checkbox" name="confirm" /> זו מטלה נוספת</label>
          </div>}
          <p>הניקוד עשוי להשתנות לפי הצבעות ולפי הגדרות הביקוש, עד 120% מהבסיס.</p>
          <p className="big" role="status">ניקוד בסיסי: <strong><Icon name="bolt" /> {points} נק׳</strong></p>
          <button aria-disabled={busy}>{busy ? 'מפרסמים…' : 'פרסום ללוח'}</button>
        </form>
      )}
    </div>
  );
}
