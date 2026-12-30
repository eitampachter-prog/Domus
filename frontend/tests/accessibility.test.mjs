// Accessibility rules that are easy to break by accident. They read the source, so no server is needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { photoAlt } from '../lib/labels.js';

const files = fs.readdirSync('app', { recursive: true }).map((f) => path.join('app', f));
const read = (f) => fs.readFileSync(f, 'utf8');
const css = read('app/globals.css');

// The last definition of a color wins, as in the browser.
const color = (name) => [...css.matchAll(new RegExp(`--${name}: (#[0-9a-f]{6})`, 'g'))].at(-1)[1];
const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('every screen has its own title', () => {
  const pages = files.filter((f) => path.basename(f) === 'page.js');
  assert.ok(pages.length > 15);
  const titles = [];
  for (const f of pages) {
    const s = read(f);
    assert.match(s, /export const (metadata = \{ title: '|generateMetadata = )/, f);
    const title = s.match(/metadata = \{ title: '([^']+)'/)?.[1];
    if (title) titles.push(title);
  }
  assert.equal(new Set(titles).size, titles.length, 'titles are different from each other');
});

test('text is readable on every surface of the palette (4.5:1)', () => {
  const surfaces = ['bg', 'mint', 'coral', 'amber', 'butter', 'pink', 'sage', 'peri', 'soft'].map(color).concat('#ffffff');
  for (const text of ['ink', 'muted'])
    for (const surface of surfaces)
      assert.ok(contrast(color(text), surface) >= 4.5, `${text} on ${surface}: ${contrast(color(text), surface).toFixed(2)}`);
  for (const text of ['mint-text', 'coral-text', 'amber-text'])
    for (const surface of [color('bg'), '#ffffff'])
      assert.ok(contrast(color(text), surface) >= 4.5, `${text} on ${surface}`);
});

test('error and missing pages stay in Hebrew and have a main landmark', () => {
  for (const f of ['app/error.js', 'app/global-error.js', 'app/not-found.js', 'app/suspended/page.js'])
    assert.match(read(f), /<main id="main">/, f);
  assert.match(read('app/global-error.js'), /<html lang="he" dir="rtl">/);
});

test('a busy button keeps the keyboard focus', () => {
  for (const f of files.filter((f) => f.endsWith('.js')))
    assert.doesNotMatch(read(f), /[^-]disabled=\{(busy|pending)\}/, `${f}: use aria-disabled and ignore the second press`);
});

test('a photo description from its uploader is added to the general one', () => {
  assert.equal(photoAlt('לפני הביצוע', 'כיור מלא בכלים'), 'לפני הביצוע: כיור מלא בכלים');
  assert.equal(photoAlt('לפני הביצוע', null), 'לפני הביצוע');
  for (const f of ['app/(app)/tasks/new/NewTaskFlow.js', 'app/(app)/tasks/[id]/complete/CompleteFlow.js'])
    assert.match(read(f), /<label>מה (רואים|יראו) בתמונה\? \(לא חובה\)/, f);
});

test('the vacation notice shows only to a member who is on vacation', () => {
  assert.match(read('app/(app)/page.js'), /\{data\.away\[me\.id\] && <AwayBanner /);
});

test('removing a profile picture needs a second step and keeps the keyboard focus', () => {
  const s = read('app/PictureSetting.js');
  assert.match(s, /<details className="confirm">[\s\S]*save\(null\)/);
  assert.match(s, /if \(!file\) input\.current\?\.focus\(\)/);
});

test('leaving a home and deleting an account need a second step', () => {
  assert.match(read('app/(app)/settings/page.js'), /<details className="confirm">\s*<summary>עזיבת הבית<\/summary>\s*<form action=\{leaveHome\}>/);
  assert.match(read('app/(app)/settings/page.js'), /<details className="confirm">\s*<summary>מחיקת הדירה<\/summary>\s*<form action=\{deleteHome\}>/);
  assert.match(read('app/DeleteAccount.js'), /<details className="confirm">\s*<summary>[^<]+<\/summary>\s*<form action=\{deleteAccount\}>/);
  for (const f of ['app/(app)/settings/page.js', 'app/join/page.js']) assert.match(read(f), /<DeleteAccount/, f);
});

test('the privacy page is public and linked before an account is opened', () => {
  assert.match(read('proxy.js'), /publicRoutes: \[[^\]]*'\/privacy'/);
  for (const f of ['app/layout.js', 'app/auth/sign-up/page.js', 'app/auth/sign-in/page.js', 'app/(app)/settings/page.js'])
    assert.match(read(f), /href="\/privacy"/, f);
});

test('the team can be reached by email from the public statements', () => {
  for (const f of ['app/privacy/page.js', 'app/accessibility/page.js', 'app/suspended/page.js'])
    assert.match(read(f), /mailto:\$\{CONTACT_EMAIL\}/, f);
});

test('deleting a photo needs a second step', () => {
  assert.match(read('app/(app)/tasks/[id]/page.js'), /<details className="confirm">[\s\S]*action=\{deletePhoto\}/);
});
