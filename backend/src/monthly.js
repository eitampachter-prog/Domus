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
 * @param members [{ id, name, is_admin, opening_balance, avatar?, joined: 'YYYY-MM', left?: 'YYYY-MM', away?: Set of 'YYYY-MM' on vacation }]
 * @param earned  [{ member_id, month: 'YYYY-MM', points }]
 * @param current 'YYYY-MM'
 */
export function standings(members, earned, current) {
  const points = new Map(earned.map((e) => [`${e.member_id} ${e.month}`, e.points]));
  const first = [...members.map((m) => m.joined), ...earned.map((e) => e.month)].sort()[0] ?? current;
  let carry = new Map();
  let last = null;
  const history = []; // finished months, newest first
  // Equal scores share a place.
  const placeIn = (rows, row) => 1 + rows.filter((o) => o.balance > row.balance).length;
  for (let month = first; ; month = nextMonth(month)) {
    const rows = members
      // Someone who left still counts in the months they finished, so past results do not change.
      .filter((m) => (m.joined <= month || points.has(`${m.id} ${month}`)) && !(m.left <= month))
      .map((m) => {
        const opening = m.joined === month ? m.opening_balance : 0;
        const extra = carry.get(m.id) ?? 0;
        const own = points.get(`${m.id} ${month}`) ?? 0;
        return { id: m.id, name: m.name, is_admin: m.is_admin, joined: m.joined, away: m.away?.has(month), opening, carry: extra, balance: opening + extra + own, ...(m.avatar && { avatar: m.avatar }) };
      })
      .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name, 'he'));
    if (month >= current) {
      return { month, last, history, members: rows.map(({ joined, away, ...r }) => ({ ...r, rank: placeIn(rows, r) })) };
    }
    carry = new Map();
    last = null;
    const finished = {
      month,
      members: rows.map((r) => ({ id: r.id, name: r.name, balance: r.balance, rank: placeIn(rows, r) })),
      winners: [],
      losers: [],
    };
    // A month in which nobody had any points has nothing to show.
    if (rows.some((r) => r.balance !== 0)) history.unshift(finished);
    // No result when there is nobody to compare with, or when everyone finished level.
    // A member who was on vacation for the month neither wins nor loses it.
    const playing = rows.filter((r) => !r.away);
    if (playing.length < 2 || playing[0].balance === playing.at(-1).balance) continue;
    const winners = playing.filter((r) => r.balance === playing[0].balance);
    // Someone who joined a running home mid-month did not have all of it, so they carry no deficit.
    const losers = playing.filter((r) => r.balance === playing.at(-1).balance && (r.joined < month || r.joined === first));
    for (const r of winners) carry.set(r.id, WINNER_BONUS);
    for (const r of losers) carry.set(r.id, -LOSER_PENALTY);
    const brief = ({ id, name }) => ({ id, name });
    last = { month, winners: winners.map(brief), losers: losers.map(brief) };
    finished.winners = winners.map((r) => r.id);
    finished.losers = losers.map((r) => r.id);
  }
}
