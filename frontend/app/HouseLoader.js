// לוגו הטעינה "הבית המצוחצח": מטאטא עובר על הבית, האבק נעלם והבית קופץ משמחה.
// קישוט בלבד: הטקסט שלידו (role="status") אומר למה מחכים.
import './house-loader.css';

const dust = (n, x, y, r) => `<g class="hl-dust hl-dust${n}"><circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x + r}" cy="${y + 1}" r="${r * 0.7}"/><circle cx="${x - r * 0.8}" cy="${y + 1}" r="${r * 0.6}"/></g>`;
const spark = (n, x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})"><path class="hl-line hl-butter hl-spark hl-spark${n}" d="M0-8Q1.5-1.5 8 0 1.5 1.5 0 8-1.5 1.5-8 0-1.5-1.5 0-8Z"/></g>`;

const HOUSE = `<g class="hl-house">
  <path class="hl-line hl-coral" d="M78 40V26h8v21"/>
  <path class="hl-line hl-wall" d="M34 54v38q0 5 5 5h42q5 0 5-5V54L60 32Z"/>
  <path class="hl-line hl-roof" d="M25 58 60 28l35 30"/><path class="hl-line hl-roof hl-roof-in" d="M25 58 60 28l35 30"/>
  <g class="hl-eyes"><circle cx="51" cy="68" r="2.6"/><circle cx="69" cy="68" r="2.6"/></g>
  <path class="hl-line hl-smile" d="M55.5 75q4.5 5 9 0"/>
  <circle class="hl-pink" cx="45" cy="75" r="3"/><circle class="hl-pink" cx="75" cy="75" r="3"/>
</g>`;

// 0,0 הוא החיבור בין המקל לשערות
const BROOM = `<g class="hl-move"><g class="hl-tilt">
  <path class="hl-line hl-stick" d="M0-36V0"/><path class="hl-line hl-stick hl-stick-in" d="M0-36V0"/>
  <path class="hl-line hl-butter" d="M-7 1H7L13 21Q0 26-13 21Z"/><path class="hl-line hl-hair" d="M-4 11l-2 8M4 11l2 8M0 11v9"/>
  <rect class="hl-line hl-pink" x="-8" y="-3" width="16" height="7" rx="3"/>
</g></g>`;

const DRAWING = HOUSE + dust(1, 77, 88, 4) + dust(2, 72, 60, 3) + dust(3, 50, 88, 4) + dust(4, 43, 62, 3)
  + spark(1, 100, 34, 1) + spark(2, 18, 40, 0.8) + spark(3, 104, 78, 0.7) + BROOM;

export default function HouseLoader() {
  return <svg className="house-loader" viewBox="0 0 120 120" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: DRAWING }} />;
}
