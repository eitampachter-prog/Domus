import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../app/(app)/tasks/new/NewTaskFlow.js', import.meta.url), 'utf8');
// Exercise the actual submit handler without rendering JSX or calling the server.
const handler = source.match(/  async function publish\(e\) \{[\s\S]*?\n  \}/)?.[0];
assert.ok(handler);

function setup(publishTask, step = 'nophoto', duplicate = null) {
  const fields = new Map([['alt', 'Synthetic photo'], ['due', '2030-01-10'], ['repeat', '7']]);
  if (duplicate) fields.set('confirm', 'on');
  const state = { busy: false, error: '', duplicate, redirects: [], requests: [] };
  const scope = {
    step, duplicate, title: 'Synthetic task', category: 'cleaning', complexity: 'medium',
    photo: { id: 'synthetic-photo' },
    FormData: function (target) { return target; },
    get busy() { return state.busy; },
    setBusy: (value) => { state.busy = value; },
    setError: (value) => { state.error = value; },
    setDuplicate: (value) => { state.duplicate = value; },
    publishTask: (input) => { state.requests.push({ ...input }); return publishTask(input); },
    window: { location: { assign: (url) => state.redirects.push(url) } },
  };
  const publish = runInNewContext(handler + '\n publish;', scope);
  return { state, submit: () => publish({ currentTarget: fields, preventDefault() {} }) };
}

test('successful publish redirects and a second submit while busy makes no request', async () => {
  const response = Promise.withResolvers();
  const { state, submit } = setup(() => response.promise);
  const pending = submit();
  await submit();
  assert.equal(state.requests.length, 1);
  response.resolve({ ok: true, id: 42 });
  await pending;
  assert.deepEqual(state.redirects, ['/tasks/42?msg=published']);
  assert.equal(state.busy, true);
});

test('duplicate response releases busy and exposes the existing task for confirmation', async () => {
  const { state, submit } = setup(async () => ({ ok: false, duplicate: 19 }));
  await submit();
  assert.equal(state.requests[0].confirmDuplicate, null);
  assert.equal(state.duplicate, 19);
  assert.equal(state.busy, false);
  assert.deepEqual(state.redirects, []);
});

test('rejected publish clears busy, keeps the draft and waits for manual resubmission', async () => {
  const { state, submit } = setup(async () => { throw new Error('Synthetic response loss'); }, 'confirm', 19);
  await assert.doesNotReject(submit);
  assert.equal(state.busy, false);
  assert.match(state.error, /ייתכן שהמטלה פורסמה.*בדקו.*בלוח.*לפני ניסיון נוסף/);
  assert.equal(state.duplicate, 19);
  assert.deepEqual(state.redirects, []);
  assert.equal(state.requests.length, 1);

  await submit();
  assert.deepEqual(state.requests, Array(2).fill({
    title: 'Synthetic task', category: 'cleaning', complexity: 'medium',
    photoId: 'synthetic-photo', photoAlt: 'Synthetic photo',
    dueOn: '2030-01-10', repeatDays: 7, confirmDuplicate: 19,
  }));
});
