'use client';

import CameraDenied from './CameraDenied.js';
import { useEffect, useRef, useState } from 'react';

const PANELS = { idle: 'הוספת תמונה', camera: 'המצלמה פתוחה', unavailable: 'הוספת תמונה', preview: 'התמונה מוכנה, תצוגה מקדימה לפני שליחה' };

// onPreview tells the screen that a new photo is waiting, so it can hide what it said about the previous one.
export default function PhotoPicker({ onChoose, onPreview, label = 'צילום במצלמה' }) {
  const video = useRef(null);
  const panel = useRef(null);
  const shown = useRef('idle');
  const [selection, setSelection] = useState(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState('idle');

  // The pressed button is gone once the panel changes, so the focus moves to the new panel.
  // The camera dialog takes the focus by itself.
  const view = selection ? 'preview' : mode;
  useEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    if (view !== 'denied') panel.current?.focus();
  }, [view]);

  useEffect(() => {
    if (mode !== 'camera') return;
    let closed = false;
    let stream;
    const stop = () => stream?.getTracks().forEach(track => track.stop());
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } }, audio: false,
        });
        if (closed) return stop();
        video.current.srcObject = stream;
        await video.current.play();
      } catch (error) {
        if (!closed) setMode(error.name === 'NotAllowedError' ? 'denied' : 'unavailable');
      }
    }
    const hide = () => {
      if (document.hidden) {
        stop();
        setMode('idle');
      }
    };
    document.addEventListener('visibilitychange', hide);
    open();
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [mode]);

  useEffect(() => () => {
    if (selection) URL.revokeObjectURL(selection.url);
  }, [selection]);

  function preview(file) {
    setMode('idle');
    setSelection({ file, url: URL.createObjectURL(file) });
    onPreview?.(true);
  }

  function capture() {
    const source = video.current;
    if (!source?.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = source.videoWidth;
    canvas.height = source.videoHeight;
    canvas.getContext('2d').drawImage(source, 0, 0);
    canvas.toBlob(blob => {
      if (video.current !== source) return;
      if (blob) preview(blob);
      else setMode('unavailable');
    }, 'image/jpeg', 0.92);
  }

  if (selection) {
    return (
      <div key="preview" ref={panel} role="group" aria-label={PANELS.preview} tabIndex={-1} className="capture-panel">
        <img className="photo" src={selection.url} alt="תצוגה מקדימה לפני שליחה" />
        <p>יש לוודא שאין בתמונה פרטים אישיים שלא מיועדים לשיתוף עם השותפים.</p>
        <button type="button" onClick={() => onChoose(selection.file)}>שליחה לבדיקה</button>
        <button type="button" className="secondary" onClick={() => { setSelection(null); onPreview?.(false); }}>בחירת תמונה אחרת</button>
      </div>
    );
  }

  return (
    <div ref={panel} role="group" aria-label={PANELS[mode] ?? PANELS.idle} tabIndex={-1} className="capture-panel">
      {mode === 'camera' ? (
        <>
          <video onCanPlay={() => setReady(true)} ref={video} playsInline muted aria-label="תצוגה מקדימה של המצלמה" />
          <button key="shoot" type="button" disabled={!ready} onClick={capture}>צילום התמונה</button>
          <button key="cancel" type="button" className="secondary" onClick={() => setMode('idle')}>ביטול הצילום</button>
        </>
      ) : (
        <>
          {mode === 'denied' && (
            <CameraDenied onBack={() => setMode('idle')} onRetry={() => setMode('camera')} onChoose={preview} />
          )}
          {mode === 'unavailable' && <p role="alert">המצלמה לא זמינה. אפשר לסגור יישומים שמשתמשים בה או לבחור תמונה.</p>}
          <button type="button" onClick={() => { setReady(false); setMode('camera'); }}>{mode === 'idle' ? label : 'ניסיון נוסף לפתוח מצלמה'}</button>
          <label className="button file secondary">בחירה מהגלריה
            <input type="file" accept="image/*" onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) preview(file);
            }} />
          </label>
        </>
      )}
    </div>
  );
}
