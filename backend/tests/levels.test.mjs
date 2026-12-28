import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelFor, TITLES } from '../src/levels.js';

test('a new level opens every 200 points', () => {
  assert.equal(levelFor(0).title, TITLES[0]);
  assert.equal(levelFor(199).remaining, 1);
  assert.deepEqual(levelFor(200), { level: 2, title: TITLES[1], total: 200, next: TITLES[2], remaining: 200, progress: 0 });
  assert.equal(levelFor(345).progress, 72);
});

test('the last level has no next goal', () => {
  const top = levelFor(5000);
  assert.deepEqual([top.title, top.next, top.remaining, top.progress], [TITLES.at(-1), null, 0, 100]);
  assert.equal(levelFor(undefined).level, 1);
});
