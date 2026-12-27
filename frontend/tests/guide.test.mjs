import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDEAS, areasFor, byArea, ideasLeft } from '../lib/guide.js';

const tip = (title, area = null) => ({ title, area });

test('tips are grouped by room, and tips with no room belong to the whole home', () => {
  const groups = byArea([tip('א'), tip('ב', 'מטבח'), tip('ג', 'מטבח')]);
  assert.deepEqual(groups.map((g) => [g.title, g.items.length]), [['לכל הבית', 1], ['מטבח', 2]]);
  assert.deepEqual(byArea([]), []);
});

test('an idea disappears once the home has a tip about it', () => {
  assert.deepEqual(ideasLeft([]), IDEAS);
  assert.ok(!ideasLeft([tip(IDEAS[0])]).includes(IDEAS[0]));
});

test('rooms the home already uses are suggested once', () => {
  const areas = areasFor([tip('א', 'מחסן'), tip('ב', 'מחסן'), tip('ג', 'מטבח'), tip('ד')]);
  assert.equal(areas.filter((a) => a === 'מחסן').length, 1);
  assert.equal(new Set(areas).size, areas.length);
  assert.ok(!areas.includes(null));
});
