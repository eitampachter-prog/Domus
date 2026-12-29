import Icon from '../icons.js';

// Three short reasons to sign in, shared by the sign-in and sign-up screens.
const PERKS = [
  ['camera', 'מצלמים', 'את מה שצריך לעשות'],
  ['sparkle', 'מקבלים ניקוד', 'הבינה המלאכותית מעריכה את המאמץ'],
  ['scales', 'מתחלקים בהוגנות', 'בלי ויכוחים בבית'],
];

export default function Perks() {
  return (
    <ul className="perks" aria-label="מה עושים ב־Domus">
      {PERKS.map(([icon, title, text]) => (
        <li key={title}><span className="perk-ico"><Icon name={icon} /></span><strong>{title}</strong><span>{text}</span></li>
      ))}
    </ul>
  );
}
