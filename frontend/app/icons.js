// אייקונים מונפשים בסגנון האפליקציה. קישוט בלבד: הטקסט שלידם נושא את המשמעות.
import './icons.css';

const ICONS = {
  plane: ['swing', '<path class="fill" d="M10 3.5a1.5 1.5 0 0 1 3 0V9l8 5v2l-8-2.500V19l2.500 2v1L12 21l-3.500 1v-1L11 19v-5.500L3 16v-2l7-5z"/>'],
  home: ['bounce', '<path class="fill" d="M5 10v10h14V10l-7-6z"/><path d="M3 11l9-8 9 8M10 20v-6h4v6"/>'],
  board: ['wiggle', '<rect class="fill" x="5" y="5" width="14" height="16" rx="3"/><path d="M9 3h6v4H9zM9 12h6M9 16h4"/>'],
  plus: ['spin', '<path d="M12 5v14M5 12h14"/>'],
  bolt: ['pulse', '<path class="fill" d="M13 2 4 14h7l-1 8 10-13h-7z"/>'],
  user: ['bounce', '<circle class="fill" cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'],
  users: ['bounce', '<circle class="fill" cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.500 3.500-5 7-5s6.200 1.500 7 5M16 5a3.500 3.500 0 0 1 0 6.500M18 15c2.200.7 3.500 2.300 4 5"/>'],
  search: ['swing', '<circle class="fill" cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/>'],
  camera: ['wiggle', '<path class="fill" d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.500" r="3.500"/>'],
  warning: ['wiggle', '<path class="fill" d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'],
  retry: ['spin', '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>'],
  party: ['pulse', '<path class="fill" d="m3 21 5-13 8 8z"/><path d="M13 7c0-2 1-3 3-3M16 11c2-1 3-1 5 0M11 3v1M20 5h.01M20 17h.01"/>'],
  open: ['pulse', '<circle cx="12" cy="12" r="8"/><circle class="fill" cx="12" cy="12" r="3.500"/>'],
  hourglass: ['flip', '<path d="M6 3h12M6 21h12M8 3v3c0 3 4 4 4 6s-4 3-4 6v3M16 3v3c0 3-4 4-4 6s4 3 4 6v3"/>'],
  done: ['draw', '<circle class="fill" cx="12" cy="12" r="9"/><path class="draw" pathLength="1" d="m7.500 12.500 3 3 6-6.500"/>'],
  check: ['draw', '<path class="draw" pathLength="1" d="m4 12.500 5.500 5.500L20 6.500"/>'],
  cross: ['draw', '<path class="draw" pathLength="1" d="M6 6l12 12M18 6 6 18"/>'],
  return: ['swing', '<path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 0 0-10"/>'],
  bath: ['bounce', '<path class="fill" d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path d="M6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"/>'],
  cart: ['bounce', '<path class="fill" d="M6 7h15l-2 8H8z"/><path d="M2 3h3l3 12"/><circle cx="9" cy="20" r="1.500"/><circle cx="18" cy="20" r="1.500"/>'],
  receipt: ['wiggle', '<path class="fill" d="M5 3h14v18l-2.300-1.500L14.300 21 12 19.500 9.700 21l-2.400-1.500L5 21z"/><path d="M9 8h6M9 12h6"/>'],
  sparkle: ['pulse', '<path class="fill" d="m11 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M19 3v4M17 5h4"/>'],
  star: ['pulse', '<path class="fill" d="m12 3 2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800l-5.400 2.900 1.100-6.100-4.500-4.200 6.100-.8z"/>'],
  clock: ['swing', '<circle class="fill" cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>'],
  gear: ['spin', '<circle class="fill" cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900 7 7M17 17l2.100 2.100M19.100 4.900 17 7M7 17l-2.100 2.100"/><circle cx="12" cy="12" r="7"/>'],
  scales: ['swing', '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>'],
  sponge: ['wiggle', '<rect class="fill" x="3" y="9" width="18" height="11" rx="4"/><path d="M8 14h.01M13 16h.01M16 13h.01"/><circle cx="8" cy="4.500" r="1.500"/><circle cx="15" cy="4" r="2"/>'],
  lock: ['wiggle', '<rect class="fill" x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>'],
  medal: ['swing', '<circle class="fill" cx="12" cy="15" r="6"/><path d="M8 3l3 6M16 3l-3 6M12 13v4"/>'],
  handshake: ['bounce', '<path class="fill" d="M3 8h4l3 2h4l3-2h4v7h-4l-4 4-6-4H3z"/><path d="m10 10-2 3c1 1.500 2.500 1.500 4 0l5 3"/>'],
  rock: ['bounce', '<path class="fill" d="M6 11V8a2 2 0 0 1 3.500-1 2 2 0 0 1 3.500 0 2 2 0 0 1 3.500.5A2 2 0 0 1 19 9v5c0 4-3 7-7 7s-6-3-6-6z"/><path d="M9.500 7v5M13 7v5M16.500 8v4M6 12h7"/>'],
  paper: ['wiggle', '<path class="fill" d="M7 13V6a1.500 1.500 0 0 1 3 0V4a1.500 1.500 0 0 1 3 0v1a1.500 1.500 0 0 1 3 0v2a1.500 1.500 0 0 1 3 0v8a7 7 0 0 1-12 4l-3-5c-1-2 1-3 3-1z"/><path d="M10 6v5M13 5v6M16 7v4"/>'],
  scissors: ['wiggle', '<circle class="fill" cx="6" cy="6" r="3"/><circle class="fill" cx="6" cy="18" r="3"/><path d="M8.500 8 20 18M8.500 16 20 6"/>'],
  bell: ['swing', '<path class="fill" d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>'],
  leaf: ['swing', '<path class="fill" d="M5 19C4 9 11 4 20 4c0 10-6 16-15 15z"/><path d="M5 19c3-6 6-8 10-10"/>'],
  up: ['bounce', '<path class="fill" d="M12 4 3 20h18z"/>'],
};

export default function Icon({ name }) {
  const [anim, shapes] = ICONS[name] ?? ICONS.open;
  return <svg className={`ico a-${anim}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: shapes }} />;
}
