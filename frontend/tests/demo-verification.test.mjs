import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Run the static demo's real state transitions with a controlled verification clock.
// Rendering is omitted; no backend, credentials, camera or network is involved.
function demo() {
  const html = readFileSync(new URL('../public/demo/index.html', import.meta.url), 'utf8');
  const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const timers = [];
  const context = vm.createContext({
    document: { addEventListener() {} },
    setTimeout(fn) { timers.push(fn); return timers.length; },
  });
  vm.runInContext(source.replace(/render\(\);\s*$/, 'render = () => {};'), context);
  const run = code => vm.runInContext(code, context);
  run("S.user = 'itai'; const a = ensureFlagship('claimed'); go('complete', a.id);");
  return { run, finish: () => timers.shift()() };
}

test('an uninterrupted After verification credits the second roommate once', () => {
  const d = demo();
  d.run("verifyAfter('blob:synthetic-a')");
  d.finish();
  assert.equal(d.run('S.pts.itai'), 130);
  assert.equal(d.run("S.ledger.filter(x => x.tid === a.id && x.delta > 0).length"), 1);
});

test('leaving and reopening completion does not finish an abandoned verification', () => {
  const d = demo();
  d.run("verifyAfter('blob:synthetic-a'); go('board'); go('complete', a.id); S.after = {step:'photo'};");
  d.finish();
  assert.equal(d.run('a.status'), 'claimed');
  assert.equal(d.run('S.pts.itai'), 95);
  assert.equal(d.run('S.after.step'), 'photo');
});

test('an old verification cannot credit a different task', () => {
  const d = demo();
  d.run("verifyAfter('blob:synthetic-a'); go('board'); task(2).claimer = 'itai'; go('complete', 2); S.after = {step:'photo'};");
  d.finish();
  assert.equal(d.run('task(2).status'), 'claimed');
  assert.equal(d.run('S.pts.itai'), 95);
});

test('a replaced verification cannot credit twice', () => {
  const d = demo();
  d.run("verifyAfter('blob:synthetic-old'); verifyAfter('blob:synthetic-new');");
  d.finish();
  d.finish();
  assert.equal(d.run('S.pts.itai'), 130);
  assert.equal(d.run("S.ledger.filter(x => x.tid === a.id && x.delta > 0).length"), 1);
});
