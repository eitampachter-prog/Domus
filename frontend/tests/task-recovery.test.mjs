import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';

// Use the real actions and API client against loopback. Replace only the
// request-bound auth and Next.js helpers so no credentials are needed.
const modules = {
  'next/cache': 'export function revalidatePath() {}',
  'next/navigation': 'export function redirect(location) { throw Object.assign(new Error(location), { location }); }',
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
const { claimTask, cancelTask, releaseTask, reviewTask, submitAfter } = await import('../app/actions.js');
const { POST: upload } = await import('../app/photos/route.js');
hooks.deregister();

let mode;
let calls = 0;
const backend = createServer((request, response) => {
  calls++;
  if (mode === 'disconnect') return request.socket.destroy();
  response.writeHead(mode, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({
    ...(mode === 200 && (request.url === '/api/photos' ? { id: 'photo-fixture' } : { verdict: 'uncertain' })),
    ...(mode === 403 && { error: 'suspended' }),
    ...(mode === 409 && { error: 'not_allowed' }),
    ...(mode === 502 && { error: 'ai_unavailable' }),
  }));
});
const originalBackendUrl = process.env.BACKEND_URL;
before(async () => {
  await new Promise(resolve => backend.listen(0, '127.0.0.1', resolve));
  process.env.BACKEND_URL = 'http://127.0.0.1:' + backend.address().port;
});
after(async () => {
  await new Promise(resolve => backend.close(resolve));
  if (originalBackendUrl === undefined) delete process.env.BACKEND_URL;
  else process.env.BACKEND_URL = originalBackendUrl;
});

for (const [action, success, conflict] of [
  [claimTask, 'claimed', 'taken'],
  [cancelTask, 'cancelled', 'failed'],
  [releaseTask, 'released', 'failed'],
  [reviewTask, 'reviewed', 'failed'],
]) {
  test(action.name + ' returns to the task on an uncertain response and accepts a manual retry', async () => {
    const form = new FormData();
    form.set('id', '42');
    form.set('decision', 'approve');
    for (const [response, location] of [
      ['disconnect', '/tasks/42?msg=action_unconfirmed'],
      [500, '/tasks/42?msg=action_unconfirmed'],
      [200, '/tasks/42?msg=' + success],
      [409, '/tasks/42?msg=' + conflict],
      [401, '/auth/sign-in'],
      [403, '/suspended'],
    ]) {
      mode = response;
      const before = calls;
      await assert.rejects(action(form), { location });
      assert.equal(calls - before, 1);
    }
  });
}

test('after-photo verification distinguishes a lost result from a service response', async () => {
  for (const [response, expected] of [
    ['disconnect', { ok: false, error: 'action_unconfirmed' }],
    [500, { ok: false, error: 'action_unconfirmed' }],
    [502, { ok: false, error: 'ai_unavailable' }],
    [409, { ok: false, error: 'not_allowed' }],
    [200, { ok: true, verdict: 'uncertain' }],
  ]) {
    mode = response;
    const before = calls;
    assert.deepEqual(await submitAfter('42', 'photo-fixture', ''), expected);
    assert.equal(calls - before, 1);
  }
});

test('photo upload returns a structured error on disconnect and can be retried', async () => {
  for (const [response, status] of [['disconnect', 503], [500, 500], [200, 200]]) {
    mode = response;
    const before = calls;
    const result = await upload(new Request('http://localhost/photos', {
      method: 'POST',
      body: new Uint8Array([0xff, 0xd8, 0xff]),
    }));
    assert.equal(result.status, status);
    assert.deepEqual(await result.json(), response === 'disconnect' ? { error: 'unavailable' }
      : response === 200 ? { id: 'photo-fixture' } : {});
    assert.equal(calls - before, 1);
  }
});
