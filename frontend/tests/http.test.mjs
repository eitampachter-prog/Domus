// End-to-end checks against the built frontend (`next start`), signed out. They need no
// backend or database: a signed-out visitor must be stopped before any data is reached.
// Signed-in flows need a Neon Auth account and are covered by the backend API tests.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {createServer} from 'node:http';
import fs from 'node:fs';

const PORT = 3100;
const base = `http://localhost:${PORT}`;
let server;
let switches={};
const config=createServer((req,res)=>{
  if(req.url!=='/features'){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify(switches));
});

before(async () => {
  await new Promise(resolve=>config.listen(0,'127.0.0.1',resolve));
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    stdio: 'ignore',
    env: { ...process.env, BACKEND_URL: 'http://127.0.0.1:'+config.address().port },
  });
  for (let i = 0; i < 60; i++) {
    try { await fetch(base + '/auth/sign-in'); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error('server did not start; run `npm run build` first');
});

after(()=>config.close());
after(() => server?.kill());

const get = (path) => fetch(base + path, { redirect: 'manual' });

test('every app page sends a signed-out visitor to sign-in', async () => {
  for (const path of ['/', '/admin', '/board', '/tasks/new', '/tasks/1', '/tasks/1/complete', '/review', '/points', '/activity', '/guide', '/settings', '/join', '/created']) {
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
  const titles = new Set();
  for (const path of ['/welcome', '/auth/sign-in', '/auth/sign-up', '/auth/forgot-password', '/accessibility', '/privacy']) {
    const html = await (await get(path)).text();
    assert.match(html, /<html[^>]*lang="he"[^>]*dir="rtl"|<html[^>]*dir="rtl"[^>]*lang="he"/, path);
    assert.match(html, /href="#main"/, `${path} skip link`);
    titles.add(html.match(/<title>([^<]+)<\/title>/)[1]);
    assert.match(html, /href="\/accessibility"/, `${path} accessibility link`);
  }
  assert.equal(titles.size, 6, 'every page has its own title');
  assert.match(await (await get('/auth/sign-in')).text(), /type="password"/);
  assert.match(await (await get('/auth/sign-in')).text(), /href="\/auth\/forgot-password"/);
});

test('no session without signing in', async () => {
  const r = await get('/api/auth/get-session');
  assert.equal(r.status, 200);
  assert.equal((await r.text()).trim(), 'null');
});

test('forged action posts from a signed-out client are stopped', async () => {
  const manifest = JSON.parse(fs.readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
  const wanted = ['claimTask', 'releaseTask', 'cancelTask', 'appealTask', 'reviewTask', 'publishTask', 'submitAfter', 'createHome', 'joinHome', 'renameMe', 'rotateCode', 'setPicture', 'analyzePhoto', 'saveTip', 'deleteTip'];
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

test('public provider flags, install assets and invitation handoff',async()=>{
  const off=await (await get('/auth/sign-in')).text();
  assert.doesNotMatch(off,/המשך עם .*?Google/);
  switches={google:true,apple:true,magic:true,invites:true,pwa:true};
  try {
    const html=await (await get('/auth/sign-in')).text();
    assert.match(html,/המשך עם .*?Google/);
    assert.match(html,/<a[^>]*href="\/auth\/sign-up"[^>]*>יוצרים חשבון בכמה שניות<\/a>/);
    assert.match(html,/Apple/);
    assert.match(html,/כניסה בקישור חד־פעמי/);
    assert.match(html,/manifest.webmanifest/);
    const invite=await get('/invite/ABCD23');
    assert.equal(invite.status,303);
    assert.match(invite.headers.get('location'),/\/join$/);
    assert.match(invite.headers.get('set-cookie'),/domus-invite=ABCD23.*HttpOnly/i);
    assert.equal((await get('/invite/invalid')).status,404);
    const manifest=await (await get('/manifest.webmanifest')).json();
    assert.equal(manifest.display,'standalone');
    for(const icon of manifest.icons)assert.equal((await get(icon.src)).status,200);
    assert.match(await (await get('/sw.js')).text(),/notificationclick/);
  }finally{switches={};}
});

test('an old invitation keeps its code before guest authentication', async () => {
  const response = await get('/join?code=ABCD23');
  assert.equal(response.status, 303);
  assert.equal(new URL(response.headers.get('location'), base).pathname, '/join');
  assert.equal(new URL(response.headers.get('location'), base).search, '');
  assert.match(response.headers.get('set-cookie'), /domus-invite=ABCD23.*Path=\/join.*HttpOnly/i);
  const next = await get('/join');
  assert.match(next.headers.get('location'), /\/auth\/sign-in$/);
});
