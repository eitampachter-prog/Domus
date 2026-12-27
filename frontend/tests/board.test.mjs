import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardFilters, boardHref } from '../lib/board.js';

const tasks = [
  { id: 1, status: 'open', category: 'cleaning', area: 'מטבח' },
  { id: 2, status: 'open', category: 'cleaning', area: 'אמבטיה' },
  { id: 3, status: 'completed', category: 'cleaning', area: 'מטבח ' },
  { id: 4, status: 'open', category: 'shopping', area: null },
];
const ids = (params) => boardFilters(tasks, params).shown.map((t) => t.id);

test('no filters show every chore in the original order', () => {
  assert.deepEqual(ids(), [1, 2, 3, 4]);
});

test('category, area and status work alone and together', () => {
  assert.deepEqual(ids({ category: 'cleaning' }), [1, 2, 3]);
  assert.deepEqual(ids({ area: 'מטבח' }), [1, 3]);
  assert.deepEqual(ids({ status: 'open', category: 'cleaning', area: 'מטבח' }), [1]);
  assert.deepEqual(ids({ category: 'shopping', area: 'מטבח' }), []);
});

test('only values the household has are offered, once each', () => {
  const { categories, areas } = boardFilters(tasks);
  assert.deepEqual(categories, ['cleaning', 'shopping']);
  assert.deepEqual(areas, ['אמבטיה', 'מטבח']);
});

test('unknown, repeated or hostile URL values are ignored', () => {
  for (const bad of ['nope', '<script>', 'constructor', ['cleaning', 'shopping'], undefined]) {
    const r = boardFilters(tasks, { status: bad, category: bad, area: bad });
    assert.deepEqual(r.selected, { status: '', category: '', area: '' });
    assert.equal(r.shown.length, tasks.length);
  }
});

test('an empty household has nothing to filter by', () => {
  const r = boardFilters([], { category: 'cleaning' });
  assert.deepEqual([r.categories, r.areas, r.shown], [[], [], []]);
});

test('links keep the active filters and encode Hebrew', () => {
  assert.equal(boardHref({ status: '', category: '', area: '' }), '/board');
  const url = new URL(boardHref({ status: 'open', category: 'cleaning', area: 'חדר רחצה & שירותים' }), 'http://x');
  assert.deepEqual(Object.fromEntries(url.searchParams), { status: 'open', category: 'cleaning', area: 'חדר רחצה & שירותים' });
});
