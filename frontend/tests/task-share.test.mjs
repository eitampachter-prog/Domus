import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const auth = 'export const auth = { token: async () => ({ data: { token: "fixture" } }) };';
const modules = {
  'next/cache': 'export function revalidatePath() {}',
  'next/navigation': 'export function redirect(location) { throw Object.assign(new Error(location), { location }); }',
  '../lib/session.js': 'export async function requireUser() {}',
  '../lib/auth.js': auth,
  './auth.js': auth,
};
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const source = modules[specifier];
    return source ? { url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true }
      : next(specifier, context);
  },
});
const { shareTask } = await import('../app/actions.js').finally(() => hooks.deregister());

test('sharing sends the explicit target again on retry and never falls back after a legacy 404', async (t) => {
  const previousUrl = process.env.BACKEND_URL;
  process.env.BACKEND_URL = 'http://domus.invalid';
  t.after(() => {
    if (previousUrl === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = previousUrl;
  });
  let status = 404;
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, { method, body }) => {
    requests.push({ url, method, body: JSON.parse(body) });
    return new Response('{}', { status });
  });

  const form = new FormData();
  form.set('id', '42');
  form.set('sharing', 'true');
  const request = (sharing) => ({ url: 'http://domus.invalid/api/tasks/42/share', method: 'PUT', body: { sharing } });
  await assert.rejects(shareTask(form), { location: '/tasks/42?msg=failed' });
  assert.deepEqual(requests, [request(true)]);

  status = 200;
  await assert.rejects(shareTask(form), { location: '/tasks/42?msg=updated' });
  form.set('sharing', 'false');
  await assert.rejects(shareTask(form), { location: '/tasks/42?msg=updated' });
  assert.deepEqual(requests, [request(true), request(true), request(false)]);
});
