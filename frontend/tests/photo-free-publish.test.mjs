import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const modules = {
  'next/cache': 'export function revalidatePath() {}',
  'next/navigation': 'export function redirect(url) { throw new Error(url); }',
  '../lib/session.js': 'export async function requireUser() {}',
  '../lib/auth.js': 'export const auth = { token: async () => ({ data: { token: "fixture" } }) };',
};
modules['./auth.js'] = modules['../lib/auth.js'];
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const source = modules[specifier];
    return source ? { url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true }
      : next(specifier, context);
  },
});
const { publishTask } = await import('../app/actions.js');
hooks.deregister();

const source = readFileSync(new URL('../app/(app)/tasks/new/NewTaskFlow.js', import.meta.url), 'utf8');
// Run the actual submit handler without rendering JSX.
const handler = source.match(/  async function publish\(e\) \{[\s\S]*?\n  \}/)?.[0];
assert.ok(handler);

function setup(t, crypto, responseFor) {
  const requests = [];
  const redirects = [];
  const state = { busy: false, error: '', duplicate: null };
  const backendUrl = process.env.BACKEND_URL;
  process.env.BACKEND_URL = 'http://fixture.invalid';
  t.after(() => {
    if (backendUrl === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = backendUrl;
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'http://fixture.invalid/api/tasks');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['content-type'], 'application/json');
    requests.push(JSON.parse(options.body));
    return responseFor(requests.length);
  });
  const fields = new Map([['due', '2030-01-10'], ['repeat', '7']]);
  const scope = {
    step: 'nophoto', title: 'Synthetic task', category: 'cleaning', complexity: 'medium', crypto,
    publishing: { current: false }, publishAttempt: { current: null },
    FormData: function (target) { return target; },
    get busy() { return state.busy; },
    get duplicate() { return state.duplicate; },
    setBusy: value => { state.busy = value; },
    setDuplicate: value => { state.duplicate = value; },
    setError: value => { state.error = value; },
    publishTask,
    window: { location: { assign: url => redirects.push(url) } },
  };
  const publish = runInNewContext(handler + '\npublish;', scope);
  return { state, requests, redirects, fields, scope, submit: () => publish({ currentTarget: fields, preventDefault() {} }) };
}

test('photo-free publish sends the same key on retry and confirmation, and renews it when details change', async t => {
  const { state, requests, redirects, fields, scope, submit } = setup(t, { randomUUID }, call => {
    if (call === 1) throw new Error('Synthetic response loss');
    if (call < 4) return Response.json({ error: 'duplicate', duplicate: 19 }, { status: 409 });
    return Response.json({ id: 42 }, { status: 201 });
  });
  await submit();
  assert.equal(state.busy, false);
  assert.match(state.error, /בדקו.*בלוח.*לפני ניסיון נוסף/);
  assert.equal(requests.length, 1);
  assert.deepEqual(redirects, []);
  const [first] = requests;
  assert.match(first.requestKey, /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i);
  assert.deepEqual(first, {
    title: 'Synthetic task', category: 'cleaning', complexity: 'medium', noPhoto: true,
    dueOn: '2030-01-10', repeatDays: 7, confirmDuplicate: null, requestKey: first.requestKey,
  });

  await submit();
  assert.deepEqual(requests[1], first);
  fields.set('confirm', 'on');
  scope.title = ' Synthetic task ';
  await submit();
  assert.deepEqual(requests[2], { ...first, title: scope.title, confirmDuplicate: 19 });

  fields.set('repeat', '14');
  await submit();
  assert.equal(requests[3].repeatDays, 14);
  assert.notEqual(requests[3].requestKey, first.requestKey);
  assert.equal(requests[3].confirmDuplicate, null);
  assert.deepEqual(redirects, ['/tasks/42?msg=published']);
});

test('without randomUUID the form still sends a valid unkeyed publish', async t => {
  const { requests, redirects, submit } = setup(t, {}, () => Response.json({ id: 42 }, { status: 201 }));
  await submit();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].noPhoto, true);
  assert.equal(Object.hasOwn(requests[0], 'requestKey'), false);
  assert.deepEqual(redirects, ['/tasks/42?msg=published']);
});
