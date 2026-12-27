import { test } from 'node:test';
import assert from 'node:assert/strict';
import { milestonesFor, MILESTONES } from '../lib/milestones.js';

test('nothing is reached before the first chore, and the first one is the next goal', () => {
  const { reached, next } = milestonesFor(0);
  assert.deepEqual(reached, []);
  assert.equal(next.at, 1);
  assert.equal(next.remaining, 1);
});

test('reached milestones accumulate and the next goal shows how many chores are left', () => {
  const { reached, next } = milestonesFor(7);
  assert.deepEqual(reached.map((m) => m.at), [1, 5]);
  assert.equal(next.at, 10);
  assert.equal(next.remaining, 3);
});

test('after the last milestone there is no next goal', () => {
  const { reached, next } = milestonesFor(60);
  assert.equal(reached.length, MILESTONES.length);
  assert.equal(next, null);
});

test('bad or negative input counts as zero', () => {
  assert.deepEqual(milestonesFor(-4).reached, []);
  assert.deepEqual(milestonesFor('abc').reached, []);
  assert.deepEqual(milestonesFor(undefined).reached, []);
});
