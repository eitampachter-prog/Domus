// Personal milestones based on how many chores were credited to you.
// They are a private, warm marker: no ranking, no comparison with housemates,
// and they change no points.
export const MILESTONES = [
  { at: 1, title: 'המטלה הראשונה', text: 'הושלמה המטלה הראשונה שנזקפה לכם. כל התחלה נספרת.' },
  { at: 5, title: 'חמש מטלות', text: 'חמש מטלות שנזקפו לכם. הבית זוכר את זה.' },
  { at: 10, title: 'עשר מטלות', text: 'עשר מטלות שנזקפו לכם. עבודה יציבה.' },
  { at: 25, title: 'רבע מאה', text: 'עשרים וחמש מטלות שנזקפו לכם. מרשים, בקצב שלכם.' },
  { at: 50, title: 'חמישים מטלות', text: 'חמישים מטלות שנזקפו לכם. תודה שאתם חלק מהבית.' },
];

// Returns the milestones already reached and the next one to aim for (or null when all are reached).
export function milestonesFor(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const reached = MILESTONES.filter((m) => n >= m.at);
  const next = MILESTONES.find((m) => n < m.at) ?? null;
  return { reached, next: next ? { ...next, remaining: next.at - n } : null };
}
