// Personal milestones based on how many chores a person has finished (alone or shared).
// They never use points, never rank people, and never change the ledger.
export const MILESTONES = [
  { id: 'first', min: 1, title: 'מטלה ראשונה', text: 'הושלמה המטלה הראשונה שלך בבית.' },
  { id: 'five', min: 5, title: 'חמש מטלות', text: 'הושלמו חמש מטלות בהשתתפות שלך.' },
  { id: 'ten', min: 10, title: 'עשר מטלות', text: 'הושלמו עשר מטלות בהשתתפות שלך.' },
  { id: 'twenty_five', min: 25, title: 'עשרים וחמש מטלות', text: 'הושלמו עשרים וחמש מטלות בהשתתפות שלך.' },
];

const toCount = (value) => {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function achievementsFor(value) {
  const count = toCount(value);
  const earned = MILESTONES.filter((m) => count >= m.min).map(({ id, title, text }) => ({ id, title, text }));
  const next = MILESTONES.find((m) => count < m.min);
  return {
    count,
    earned,
    next: next ? { id: next.id, title: next.title, remaining: next.min - count } : null,
  };
}
