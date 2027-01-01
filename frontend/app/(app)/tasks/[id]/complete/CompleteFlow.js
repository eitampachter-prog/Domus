'use client';

import Icon from '../../../../icons.js';
import { useEffect, useRef, useState } from 'react';
import Appeal from '../../../../Appeal.js';
import HouseLoader from '../../../../HouseLoader.js';
import KarmaRing from './KarmaRing.js';
import PhotoPicker from '../../../../PhotoPicker.js';
import { submitAfter } from '../../../../actions.js';
import { MESSAGES, photoAlt, proofOf } from '../../../../../lib/labels.js';
import { uploadError, uploadPhoto } from '../../../../upload.js';

export default function CompleteFlow({ task }) {
  const [state, setState] = useState({ step: 'photo' }); // photo | checking | result
  const proof = proofOf(task);
  const [error, setError] = useState('');
  const [alt, setAlt] = useState(''); // kept while a photo is taken again
  const heading = useRef(null);
  const submitting = useRef(false);
  useEffect(() => heading.current?.focus(), [state.step, state.result?.verdict]);

  async function onFile(file) {
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    setState({ step: 'checking' });
    let verifying = false;
    try {
      const up = await uploadPhoto(file);
      URL.revokeObjectURL(up.preview);
      verifying = true;
      const r = await submitAfter(task.id, up.id, alt);
      if (!r.ok) throw new Error(r.error);
      setState({ step: 'result', result: r, afterId: up.id });
    } catch (err) {
      setError(err.message === 'ai_unavailable' ? 'האימות לא זמין כרגע. אפשר לנסות שוב מאוחר יותר.'
        : err.message === 'ai_paused' ? 'נשלחו כמה תמונות שלא קשורות למטלות, ולכן הבדיקה בהפסקה קצרה. המטלה נשארת אצלך, ואפשר לנסות שוב בעוד שעה.'
        : err.message === 'not_allowed' ? 'אי אפשר להגיש את המטלה כרגע. ייתכן שמישהו כבר טיפל בה.'
        : err.message === 'photo_used' || err.message === 'photo_required' ? 'אי אפשר לאמת עם התמונה הזאת. אפשר לבחור תמונה אחרת.'
        : verifying ? MESSAGES.action_unconfirmed : uploadError(err));
      setState({ step: 'photo' });
    } finally {
      submitting.current = false;
    }
  }

  const { step, result, afterId } = state;
  return (
    <div>
      <p role="alert" className="error">{error}</p>
      {step === 'photo' && (
        <section className="proof" aria-labelledby="c1">
          <h2 id="c1" ref={heading} tabIndex={-1}>{proof.button}</h2>
          <p>{proof.hint} התמונה היא ההוכחה לביצוע, ולכן אי אפשר לסיים בלעדיה.</p>
          {task.beforePhotoId && <figure><img className="photo" src={`/photos/${task.beforePhotoId}`} alt={photoAlt('המצב לפני ביצוע המטלה', task.beforeAlt)} /><figcaption>לפני הביצוע · כדאי לצלם מאותה זווית</figcaption></figure>}
          <label>מה יראו בתמונה? (לא חובה)<input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={200} aria-describedby="alt-hint" placeholder="למשל: כיור ריק ונקי" /></label>
          <p id="alt-hint" className="hint">התיאור יוקרא לשותפים שמשתמשים בקורא מסך.</p>
          <PhotoPicker onChoose={onFile} label={proof.button} onPreview={(picked) => { if (picked) setError(''); }} />
        </section>
      )}
      {error && <a href={`/tasks/${task.id}`}>חזרה לפרטי המטלה</a>}
      {step === 'checking' && (
        <section aria-busy="true">
          <h2 ref={heading} tabIndex={-1}>בודקים…</h2>
          <div className="scan">
            <HouseLoader />
            <p role="status">מעלים את התמונה ובודקים אותה</p>
          </div>
        </section>
      )}
      {step === 'result' && (
        <section aria-labelledby="c3" className={`result ${result.verdict}`}>
          {result.demo && <p className="notice">מצב הדגמה: האימות לא בדק את תוכן התמונות.</p>}
          {result.verdict === 'approved' && (
            <>
              <h2 id="c3" ref={heading} tabIndex={-1}><span className="confetti" aria-hidden="true"><Icon name="party" /></span> אומת! +{Math.ceil(result.task.points / (1 + (result.task.helpers?.length ?? 0)))} נק׳</h2>
              {task.beforePhotoId && <div className="photos compare">
                <figure><img className="photo" src={`/photos/${task.beforePhotoId}`} alt={photoAlt('לפני הביצוע', task.beforeAlt)} /><figcaption>לפני</figcaption></figure>
                <figure><img className="photo" src={`/photos/${afterId}`} alt={photoAlt('אחרי הביצוע', alt.trim())} /><figcaption>אחרי</figcaption></figure>
              </div>}
              <p>{result.reason}</p>
              <p>הנקודות נוספו למאזן שלך.</p>
              {result.karma && <KarmaRing {...result.karma} />}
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
                <Appeal id={task.id} />
              </div>
            </>
          )}
          {result.verdict === 'uncertain' && (
            <>
              <h2 id="c3" ref={heading} tabIndex={-1}>עוברים לבדיקה אנושית</h2>
              <p>{result.reason}</p>
              <p>לא היה אפשר להכריע לבד. שותף אחר יבדוק, והנקודות ייזקפו אם יאשר.</p>
              <a className="button" href={`/tasks/${task.id}`}>לפרטי המטלה</a>
            </>
          )}
        </section>
      )}
    </div>
  );
}
