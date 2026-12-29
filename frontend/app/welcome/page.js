import Icon from '../icons.js';
import Link from 'next/link';
import { ONBOARDING } from '../art.js';
import { Art, Brand } from '../brand.js';

export const metadata = { title: 'ברוכים הבאים' };

export default function Welcome() {
  return (
    <main id="main" className="center">
      <Brand />
      <Art svg={ONBOARDING} width={320} />
      <h1>שותפים, על מלא</h1>
      <p>מצלמים את המטלה, בינה מלאכותית מעריכה את המאמץ ומציעה ניקוד, ואחרי אימות הביצוע הנקודות נזקפות לכם.</p>
      <ol className="stats" aria-label="איך זה עובד">
        <li><Icon name="camera" /> מצלמים</li>
        <li><Icon name="star" /> מקבלים ניקוד</li>
        <li><Icon name="done" /> מאמתים וצוברים</li>
      </ol>
      <Link className="button wide" href="/auth/sign-up">מתחילים</Link>
      <p>כבר יש לך חשבון? <Link className="touch-link" href="/auth/sign-in">התחברות</Link></p>
    </main>
  );
}
