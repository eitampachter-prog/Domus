'use client';

import { useEffect, useRef, useState } from 'react';

// Based on Maayan's design/camera-denied. Site permissions belong to the browser.
export default function CameraDenied({ onBack, onRetry, onChoose }) {
  const dialog = useRef(null);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog ref={dialog} className="camera-denied" aria-labelledby="camera-title" onCancel={onBack}>
      <div className="camera-screen">
        <button type="button" className="camera-back" aria-label="חזרה למסך הקודם" onClick={onBack}>→</button>
        <div className="camera-content">
          <svg viewBox="0 0 200 170" aria-hidden="true">
            <circle cx="100" cy="85" r="80" fill="#f8e17c"/>
            <path d="M76 52l8-12h32l8 12h20a10 10 0 0 1 10 10v54a10 10 0 0 1-10 10H56a10 10 0 0 1-10-10V62a10 10 0 0 1 10-10z" fill="#fff" stroke="#141414" strokeWidth="5" strokeLinejoin="round"/>
            <circle cx="100" cy="90" r="22" fill="#c6cbf4" stroke="#141414" strokeWidth="4"/>
            <circle cx="138" cy="68" r="4" fill="#141414"/>
            <circle cx="146" cy="122" r="22" fill="#141414" stroke="#fff" strokeWidth="4"/>
            <rect x="136" y="120" width="20" height="15" rx="3" fill="#fff"/>
            <path d="M140 120v-5a6 6 0 0 1 12 0v5" fill="none" stroke="#fff" strokeWidth="3"/>
          </svg>
          <h2 id="camera-title">אופס, אין לנו גישה למצלמה</h2>
          <p>כדי לצלם תמונה של המטלה ולתעד את ההתקדמות, <bdi>Domus</bdi> צריכה הרשאה להשתמש במצלמה שלך.</p>
          {help && (
            <p role="status">יש לפתוח את הגדרות האתר ליד שורת הכתובת, לבחור ״מצלמה״ ולאפשר גישה. אם האפשרות חסומה, כדאי לבדוק גם את הרשאת המצלמה של הדפדפן בהגדרות המכשיר.</p>
          )}
          <button type="button" className="camera-primary" onClick={help ? onRetry : () => setHelp(true)}>
            {help ? 'ניסיון נוסף לפתוח מצלמה' : 'איך מאפשרים גישה בהגדרות?'}
          </button>
          <button type="button" onClick={onBack}>חזרה למסך הקודם</button>
          <label className="camera-gallery file">בחירה מהגלריה
            <input type="file" accept="image/*" onChange={e => {
              const file = e.target.files?.[0];
              if (file) onChoose(file);
            }} />
          </label>
          <small>אפשר לשנות את הרשאת המצלמה בכל עת דרך הגדרות המכשיר.</small>
        </div>
      </div>
    </dialog>
  );
}
