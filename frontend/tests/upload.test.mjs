import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shrink, squared, uploadPhoto } from '../app/upload.js';

function fixture(t, { width = 4000, height = 2000, contextMissing = false, drawFails = false, encodeFails = false, decodeFails = false } = {}) {
  const previous = { document: globalThis.document, createImageBitmap: globalThis.createImageBitmap };
  let closed = 0;
  const bitmap = { width, height, close() { closed++; } };
  const draws = [];
  const context = { drawImage(...args) { if (drawFails) throw new Error('draw_failed'); draws.push(args); }, fillRect() {} };
  const blob = new Blob(['image'], { type: 'image/jpeg' });
  const canvas = { width: 0, height: 0, getContext: () => contextMissing ? null : context, toBlob(callback, type) { assert.equal(closed, 1, 'bitmap released before encoding'); assert.equal(type, 'image/jpeg'); callback(encodeFails ? null : blob); } };
  globalThis.createImageBitmap = async () => { if (decodeFails) throw new Error('decode_failed'); return bitmap; };
  globalThis.document = { createElement(tag) { assert.equal(tag, 'canvas'); return canvas; } };
  t.after(() => { for (const [key, val] of Object.entries(previous)) { if (val === undefined) delete globalThis[key]; else globalThis[key] = val; } });
  return { canvas, draws, blob, closed: () => closed };
}

test('shrink preserves aspect ratio, JPEG and releases bitmap', async t => {
  const f = fixture(t);
  assert.equal(await shrink({}), f.blob);
  assert.deepEqual([f.canvas.width, f.canvas.height], [1280, 640]);
  assert.equal(f.closed(), 1);
});

test('extreme aspect ratio cannot make a zero-height canvas', async t => {
  const f = fixture(t, { width: 10000, height: 1 });
  await shrink({});
  assert.deepEqual([f.canvas.width, f.canvas.height], [1280, 1]);
});

test('square uses centre crop, releases bitmap and retains dimensions', async t => {
  const f = fixture(t);
  await squared({});
  assert.deepEqual([f.canvas.width, f.canvas.height], [256, 256]);
  assert.deepEqual(f.draws[0].slice(1), [1000, 0, 2000, 2000, 0, 0, 256, 256]);
  assert.equal(f.closed(), 1);
});

for (const prepare of [shrink, squared]) {
  for (const scenario of [{ contextMissing: true }, { drawFails: true }, { encodeFails: true }]) {
    test(`${prepare.name} releases bitmap even after ${Object.keys(scenario)[0]}`, async t => {
      const f = fixture(t, scenario);
      await assert.rejects(prepare({}));
      assert.equal(f.closed(), 1);
    });
  }
  test(`${prepare.name} handles unreadable image`, async t => {
    const f = fixture(t, { decodeFails: true });
    await assert.rejects(prepare({}), /unreadable/);
    assert.equal(f.closed(), 0);
  });
}

test('upload preview optional, and default remains available', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/photos'); assert.equal(options.method, 'POST');
    return { ok: true, json: async () => ({ id: 'picture' }) };
  });
  const create = t.mock.method(URL, 'createObjectURL', () => 'blob:preview');
  const prepare = async () => new Blob(['image']);
  assert.deepEqual(await uploadPhoto({}, prepare, { preview: false }), { id: 'picture', preview: null });
  assert.equal(create.mock.callCount(), 0);
  assert.deepEqual(await uploadPhoto({}, prepare), { id: 'picture', preview: 'blob:preview' });
  assert.equal(create.mock.callCount(), 1);
});
