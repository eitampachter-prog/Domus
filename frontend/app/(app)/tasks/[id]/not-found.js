import Link from 'next/link';

export default function TaskNotFound() {
  return (
    <section className="box" dir="rtl">
      <h1>המטלה לא נמצאה</h1>
      <p>ייתכן שהקישור ישן או שהמטלה אינה זמינה בבית שלך.</p>
      <Link className="button" href="/board">חזרה ללוח המטלות</Link>
    </section>
  );
}
