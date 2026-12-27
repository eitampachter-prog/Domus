import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekGraph } from '../lib/week.js';

const week = (...counts) => counts.map((completed, i) => ({ day: `2026-12-${21 + i}`, completed }));

test('bars are relative to the busiest day, and an empty day has no height', () => {
  const { bars, total } = weekGraph(week(0, 1, 4, 0, 2, 0, 1));
  assert.deepEqual(bars.map((b) => b.height), [0, 25, 100, 0, 50, 0, 25]);
  assert.equal(total, 8);
});

test('every day has a full sentence for screen readers, and only the last one is today', () => {
  const { bars } = weekGraph(week(0, 1, 4, 0, 2, 0, 3));
  assert.equal(bars[0].text, 'יום שני, 21 בדצמבר: אין מטלות שהושלמו');
  assert.equal(bars[1].text, 'יום שלישי, 22 בדצמבר: מטלה אחת');
  assert.equal(bars[6].text, 'היום, יום ראשון, 27 בדצמבר: 3 מטלות');
  assert.equal(bars.filter((b) => b.text.startsWith('היום')).length, 1);
  assert.equal(bars[0].date, '21.12');
});

test('the summary reads correctly for one chore and for many', () => {
  assert.match(weekGraph(week(0, 0, 0, 0, 0, 0, 1)).summary, /^מטלה אחת הושלמה/);
  assert.match(weekGraph(week(1, 0, 0, 0, 0, 0, 1)).summary, /^2 מטלות הושלמו/);
  assert.equal(weekGraph(week(0, 0, 0, 0, 0, 0, 0)).total, 0);
});
