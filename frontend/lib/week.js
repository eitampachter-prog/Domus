// Text and bar sizes for the weekly graph. Pure functions, so they are tested without a server.
const at = (day) => new Date(`${day}T12:00:00Z`);
const format = (day, options) => at(day).toLocaleDateString('he-IL', { timeZone: 'UTC', ...options });

export const chores = (n) => (n === 1 ? 'מטלה אחת' : `${n} מטלות`);

export function weekGraph(days) {
  const total = days.reduce((sum, d) => sum + d.completed, 0);
  const most = Math.max(1, ...days.map((d) => d.completed));
  return {
    total,
    summary: total === 1 ? 'מטלה אחת הושלמה בבית ב-7 הימים האחרונים.' : `${total} מטלות הושלמו בבית ב-7 הימים האחרונים.`,
    bars: days.map((d, i) => ({
      ...d,
      height: Math.round((100 * d.completed) / most),
      label: format(d.day, { weekday: 'narrow' }),
      date: format(d.day, { day: 'numeric', month: 'numeric' }),
      text: `${i === days.length - 1 ? 'היום, ' : ''}${format(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${d.completed ? chores(d.completed) : 'אין מטלות שהושלמו'}`,
    })),
  };
}
