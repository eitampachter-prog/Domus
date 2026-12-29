// Karma levels: a title for every 200 points earned since joining. They count the points
// of all months (the monthly reset does not apply) and never change the ledger or the ranking.
export const LEVEL_STEP = 200;

export const TITLES = [
  'מציל/ת הסלון',
  'אביר/ת הטאבו',
  'אלוף/ת הניקיון',
  'קוסם/ת הסדר',
  'אגדת הדירה',
];

export function levelFor(value) {
  const total = Math.max(0, Math.trunc(Number(value)) || 0);
  const index = Math.min(Math.floor(total / LEVEL_STEP), TITLES.length - 1);
  // The next title stays a surprise, so only whether there is one leaves the server.
  const next = index + 1 < TITLES.length;
  return {
    level: index + 1,
    title: TITLES[index],
    total,
    next,
    remaining: next ? (index + 1) * LEVEL_STEP - total : 0,
    progress: next ? Math.floor(((total - index * LEVEL_STEP) / LEVEL_STEP) * 100) : 100,
  };
}
