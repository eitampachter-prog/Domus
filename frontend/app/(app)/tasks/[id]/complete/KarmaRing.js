'use client';

import { useEffect, useState } from 'react';

// The number and the ring are drawn from the same value on every frame, so they rise together.
// Passing a level boundary fills the ring and starts it again toward the next title.
export default function KarmaRing({ from, to, step, titles }) {
  const [value, setValue] = useState(from);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setValue(to);
    const start = performance.now() + 350;
    let frame;
    const tick = (now) => {
      const p = Math.max(0, Math.min(1, (now - start) / 1800));
      setValue(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to]);

  const at = (total) => Math.min(Math.floor(total / step), titles.length - 1);
  const state = (total) => {
    const i = at(total);
    const next = titles[i + 1];
    return {
      percent: next ? ((total - i * step) / step) * 100 : 100,
      goal: next ? `מתוך ${(i + 1) * step} נק׳` : 'נק׳ בסך הכול',
      text: next ? `עוד ${(i + 1) * step - total} נק׳ לתואר ״${next}״` : 'הדרגה הגבוהה ביותר',
    };
  };
  const shown = state(value);

  return (
    <div className="box center">
      <h3>הקארמה שלי</h3>
      <div className="ring" aria-hidden="true">
        <svg viewBox="0 0 160 160">
          <circle className="ring-track" cx="80" cy="80" r="68" />
          <circle className="ring-arc" cx="80" cy="80" r="68" pathLength="100" strokeDasharray={`${shown.percent} 100`} />
        </svg>
        <div><b>{value}</b><span>{shown.goal}</span></div>
      </div>
      <p className="sr">{to} נק׳ מאז ההצטרפות. {state(to).text}.</p>
      <p aria-hidden="true">{shown.text}</p>
      <p role="status">{at(value) > at(from) && <strong className="levelup">דרגה חדשה: {titles[at(to)]}</strong>}</p>
    </div>
  );
}
