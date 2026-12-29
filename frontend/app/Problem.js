'use client';

// Shown instead of a screen that failed to load. The title is here because error files cannot export metadata.
export default function Problem({ retry }) {
  return (
    <div className="empty">
      <title>המסך לא נטען · Domus</title>
      <h1>המסך לא נטען</h1>
      <p role="alert">לא הצלחנו להתחבר לשרת. הנתונים שלכם שמורים. אפשר לנסות שוב בעוד רגע.</p>
      <button type="button" onClick={() => retry()}>ניסיון נוסף</button>
      <p><a className="touch-link" href="/">חזרה למסך הבית</a></p>
    </div>
  );
}
