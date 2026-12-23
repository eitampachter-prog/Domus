'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { api } from '../lib/api.js';
import { requireUser } from '../lib/session.js';

const text = (form, key) => String(form.get(key) ?? '').trim();
const idOf = (form) => (/^\d{1,9}$/.test(text(form, 'id')) ? text(form, 'id') : null);

// One action per transition. The backend decides if it is allowed.
async function transition(form, action, success, failure = 'failed') {
  await requireUser();
  const id = idOf(form);
  if (!id) redirect('/board');
  const r = await api(`/tasks/${id}/${action}`, { method: 'POST', body: action === 'review' ? { decision: text(form, 'decision'), note: text(form, 'note') } : undefined });
  redirect(`/tasks/${id}?msg=${r.ok ? success : failure}`);
}

export async function claimTask(form) { await transition(form, 'claim', 'claimed', 'taken'); }
export async function releaseTask(form) { await transition(form, 'release', 'released'); }
export async function cancelTask(form) { await transition(form, 'cancel', 'cancelled'); }
export async function appealTask(form) { await transition(form, 'appeal', 'appealed'); }
export async function reviewTask(form) { await transition(form, 'review', 'reviewed'); }

export async function analyzePhoto(photoId) {
  await requireUser();
  const r = await api('/ai/analyze', { method: 'POST', body: { photoId } });
  return r.ok ? { ok: true, ...r.data } : { ok: false, error: r.data.error ?? 'failed' };
}

export async function publishTask(input) {
  await requireUser();
  const r = await api('/tasks', { method: 'POST', body: input });
  return r.ok ? { ok: true, id: r.data.id } : { ok: false, error: r.data.error ?? 'failed' };
}

export async function submitAfter(id, photoId) {
  await requireUser();
  if (!/^\d{1,9}$/.test(String(id))) return { ok: false, error: 'failed' };
  const r = await api(`/tasks/${id}/submit`, { method: 'POST', body: { photoId } });
  revalidatePath('/', 'layout');
  return r.ok ? { ok: true, ...r.data } : { ok: false, error: r.data.error ?? 'failed' };
}

export async function createHome(form) {
  await requireUser();
  const r = await api('/households', { method: 'POST', body: { name: text(form, 'name'), memberName: text(form, 'memberName') } });
  redirect(r.ok ? '/created' : `/join?mode=create&error=${r.data.error ?? 'failed'}`);
}

export async function joinHome(form) {
  await requireUser();
  const code = text(form, 'code');
  const r = await api('/households/join', { method: 'POST', body: { code, member: text(form, 'member'), name: text(form, 'name') } });
  redirect(r.ok ? '/' : `/join?code=${encodeURIComponent(code)}&error=${r.data.error ?? 'failed'}`);
}

export async function renameMe(form) {
  await requireUser();
  const r = await api('/me', { method: 'PATCH', body: { name: text(form, 'name') } });
  redirect(`/settings?msg=${r.ok ? 'renamed' : 'invalid'}`);
}

export async function rotateCode() {
  await requireUser();
  const r = await api('/household/rotate-code', { method: 'POST' });
  redirect(`/settings?msg=${r.ok ? 'rotated' : 'failed'}`);
}
