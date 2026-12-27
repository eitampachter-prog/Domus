import Link from 'next/link';

export default function Missing() {
  return (
    <div className="empty">
      <h1>העמוד לא נמצא</h1>
      <p>ייתכן שהקישור ישן, שיש בו טעות או שהעמוד לא זמין לכם.</p>
      <Link className="button" href="/">חזרה למסך הבית</Link>
    </div>
  );
}
