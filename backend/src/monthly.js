// The monthly leaderboard. Points count for one calendar month (Israel time). Whoever finishes a month
// first starts the next one with a bonus, and whoever finishes last starts it in deficit.
// Nothing is stored or scheduled: every month is worked out from the ledger when it is read.
export const WINNER_BONUS = 10;
export const LOSER_PENALTY = 10;

const nextMonth = (month) => {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

/**
 * @param members [{ id, name, is_admin, opening_balance, joined: 'YYYY-MM' }]
 * @param earned  [{ member_id, month: 'YYYY-MM', points }]
 * @param current 'YYYY-MM'
 */
export function standings(members, earned, current) {
  const points = new Map(earned.map((e) => [`${e.member_id} ${e.month}`, e.points]));
  const first = [...members.map((m) => m.joined), ...earned.map((e) => e.month)].sort()[0] ?? current;
  let carry = new Map();
  let last = null;
  for (let month = first; ; month = nextMonth(month)) {
    const rows = members
      .filter((m) => m.joined <= month || points.has(`${m.id} ${month}`))
      .map((m) => {
        const opening = m.joined === month ? m.opening_balance : 0;
        const extra = carry.get(m.id) ?? 0;
        const own = points.get(`${m.id} ${month}`) ?? 0;
        return { id: m.id, name: m.name, is_admin: m.is_admin, joined: m.joined, opening, carry: extra, balance: opening + extra + own };
      })
      .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name, 'he'));
    if (month >= current) {
      // Equal scores share a place.
      return { month, last, members: rows.map(({ joined, ...r }) => ({ ...r, rank: 1 + rows.filter((o) => o.balance > r.balance).length })) };
    }
    carry = new Map();
    last = null;
    // No result when there is nobody to compare with, or when everyone finished level.
    if (rows.length < 2 || rows[0].balance === rows.at(-1).balance) continue;
    const winners = rows.filter((r) => r.balance === rows[0].balance);
    // Someone who joined a running home mid-month did not have all of it, so they carry no deficit.
    const losers = rows.filter((r) => r.balance === rows.at(-1).balance && (r.joined < month || r.joined === first));
    for (const r of winners) carry.set(r.id, WINNER_BONUS);
    for (const r of losers) carry.set(r.id, -LOSER_PENALTY);
    const brief = ({ id, name }) => ({ id, name });
    last = { month, winners: winners.map(brief), losers: losers.map(brief) };
  }
}
