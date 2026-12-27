import { test } from 'node:test';
import assert from 'node:assert/strict';
import { achievementsFor } from '../src/achievements.js';

test('nothing earned yet points to the first milestone', () => {
  assert.deepEqual(achievementsFor(0), {
    count: 0,
    earned: [],
    next: { id: 'first', title: 'מטלה ראשונה', remaining: 1 },
  });
});

test('milestones are earned exactly at their threshold', () => {
  assert.deepEqual(achievementsFor(4).earned.map((a) => a.id), ['first']);
  assert.deepEqual(achievementsFor(5).earned.map((a) => a.id), ['first', 'five']);
  assert.equal(achievementsFor(5).next.id, 'ten');
  assert.equal(achievementsFor(5).next.remaining, 5);
});

test('all milestones earned leaves no next one', () => {
  const done = achievementsFor(40);
  assert.equal(done.earned.length, 4);
  assert.equal(done.next, null);
});

test('bad input counts as zero and never throws', () => {
  for (const bad of [null, undefined, '', 'abc', -3, NaN, 2.9]) {
    const result = achievementsFor(bad);
    assert.equal(Number.isInteger(result.count), true);
    assert.ok(result.count >= 0);
  }
  assert.equal(achievementsFor(2.9).count, 2);
  assert.equal(achievementsFor(-3).count, 0);
});

test('output carries no points or member data', () => {
  const json = JSON.stringify(achievementsFor(12));
  assert.doesNotMatch(json, /points|balance|name/i);
});
