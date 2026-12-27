// End-to-end checks against the built frontend (`next start`), signed out. They need no
// backend or database: a signed-out visitor must be stopped before any data is reached.
// Signed-in flows need a Neon Auth account and are covered by the backend API tests.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = 3100;
const base = `http://localhost:${PORT}`;
let server;

before(async () => {
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    stdio: 'ignore',
    env: { ...process.env, BACKEND_URL: 'http://127.0.0.1:9' }, // nothing listens here
  });
  for (let i = 0; i < 60; i++) {
    try { await fetch(base + '/auth/sign-in'); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error('server did not start; run `npm run build` first');
});

after(() => server?.kill());

const get = (path) => fetch(base + path, { redirect: 'manual' });

test('every app page sends a signed-out visitor to sign-in', async () => {
  for (const path of ['/', '/board', '/tasks/new', '/tasks/1', '/tasks/1/complete', '/review', '/points', '/activity', '/settings', '/join', '/created']) {
    const r = await get(path);
    assert.equal(r.status, 307, path);
    assert.match(r.headers.get('location'), /\/auth\/sign-in$/, path);
  }
});

test('photo routes need a session', async () => {
  const r = await get('/photos/00000000-0000-0000-0000-000000000000');
  assert.equal(r.status, 307);
  const post = await fetch(base + '/photos', { method: 'POST', body: new Uint8Array([0xff, 0xd8, 0xff]), redirect: 'manual' });
  assert.equal(post.status, 307);
});

test('public pages render in Hebrew, right to left, with a skip link', async () => {
  for (const path of ['/welcome', '/auth/sign-in', '/auth/sign-up', '/accessibility']) {
    const html = await (await get(path)).text();
    assert.match(html, /<html[^>]*lang="he"[^>]*dir="rtl"|<html[^>]*dir="rtl"[^>]*lang="he"/, path);
    assert.match(html, /href="#main"/, `${path} skip link`);
    assert.match(html, /href="\/accessibility"/, `${path} accessibility link`);
  }
  assert.match(await (await get('/auth/sign-in')).text(), /type="password"/);
});

test('no session without signing in', async () => {
  const r = await get('/api/auth/get-session');
  assert.equal(r.status, 200);
  assert.equal((await r.text()).trim(), 'null');
});

test('forged action posts from a signed-out client are stopped', async () => {
  const manifest = JSON.parse(fs.readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
  const wanted = ['claimTask', 'releaseTask', 'cancelTask', 'appealTask', 'reviewTask', 'publishTask', 'submitAfter', 'createHome', 'joinHome', 'renameMe', 'rotateCode', 'analyzePhoto'];
  const actions = Object.entries(manifest.node).filter(([, v]) => wanted.includes(v.exportedName));
  assert.equal(actions.length, wanted.length, 'every action is in the build');
  for (const [id] of actions) {
    const form = new FormData();
    form.set(`$ACTION_ID_${id}`, '');
    form.set('id', '1');
    const r = await fetch(base + '/', { method: 'POST', body: form, redirect: 'manual', headers: { origin: base } });
    assert.equal(r.status, 307);
    assert.match(r.headers.get('location'), /\/auth\/sign-in$/);
  }
});

test('the demo shortcut opens the public walkthrough', async () => {
  const page = await fetch(base + '/demo');
  assert.equal(new URL(page.url).pathname, '/demo/index.html');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Domus/);
});
