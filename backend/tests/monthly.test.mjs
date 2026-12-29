import { test } from 'node:test';
import assert from 'node:assert/strict';
import { standings } from '../src/monthly.js';

const member = (id, joined = '2026-11', opening_balance = 0) => ({ id, name: id, is_admin: false, opening_balance, joined });
const earned = (member_id, month, points) => ({ member_id, month, points });
const scores = (s) => Object.fromEntries(s.members.map((m) => [m.id, m.balance]));

test('points reset each month; first place starts ahead and last place in deficit', () => {
  const s = standings([member('a'), member('b'), member('c')],
    [earned('a', '2026-11', 50), earned('b', '2026-11', 30), earned('c', '2026-11', 10)], '2026-12');
  assert.deepEqual(scores(s), { a: 10, b: 0, c: -10 });
  assert.deepEqual(s.last, { month: '2026-11', winners: [{ id: 'a', name: 'a' }], losers: [{ id: 'c', name: 'c' }] });
});

test('the bonus and deficit count in the next race, and do not pile up', () => {
  const s = standings([member('a'), member('b')],
    [earned('a', '2026-11', 20), earned('b', '2026-12', 15)], '2027-01');
  // December: a = +10, b = -10 + 15 = 5, so a leads again.
  assert.deepEqual(scores(s), { a: 10, b: -10 });
});

test('ties share a place; a level month and a lone member give no result', () => {
  const tie = standings([member('a'), member('b'), member('c')],
    [earned('a', '2026-11', 20), earned('b', '2026-11', 20)], '2026-12');
  assert.deepEqual(scores(tie), { a: 10, b: 10, c: -10 });
  assert.deepEqual(tie.members.map((m) => m.rank), [1, 1, 3]);
  assert.equal(standings([member('a'), member('b')], [], '2026-12').last, null);
  assert.equal(standings([member('a')], [earned('a', '2026-11', 20)], '2026-12').last, null);
});

test('a member who joined mid-month carries no deficit, and the opening balance counts once', () => {
  const opening = [member('a', '2026-11', 40), member('b', '2026-11')];
  assert.deepEqual(scores(standings(opening, [], '2026-11')), { a: 40, b: 0 });
  assert.deepEqual(scores(standings(opening, [], '2026-12')), { a: 10, b: -10 });
  const joined = standings([member('a', '2026-10'), member('b', '2026-11')], [earned('a', '2026-11', 5)], '2026-12');
  assert.deepEqual(scores(joined), { a: 10, b: 0 });
  assert.deepEqual(joined.last.losers, []);
});

test('finished months are kept, newest first, and empty months are left out', () => {
  const { history } = standings([member('a', '2026-09'), member('b', '2026-09')],
    [earned('a', '2026-10', 20), earned('b', '2026-11', 50)], '2026-12');
  assert.deepEqual(history.map((h) => h.month), ['2026-11', '2026-10']);
  assert.deepEqual(history[0].members.map((m) => [m.id, m.balance, m.rank]), [['b', 40, 1], ['a', 10, 2]]);
  assert.deepEqual([history[0].winners, history[0].losers], [['b'], ['a']]);
});
