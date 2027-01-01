'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api } from '../lib/api.js';
import { auth } from '../lib/auth.js';
import { requireUser } from '../lib/session.js';

const text = (form, key) => String(form.get(key) ?? '').trim();
const idOf = (form) => (/^\d{1,9}$/.test(text(form, 'id')) ? text(form, 'id') : null);

// One action per transition. The backend decides if it is allowed.
async function transition(form, action, success, failure = 'failed', method = 'POST') {
  await requireUser();
  const id = idOf(form);
  if (!id) redirect('/board');
  let body = ['review', 'appeal', 'dispute', 'vote'].includes(action) ? { note: text(form, 'note') } : undefined;
  if (action === 'share') {
    const sharing = form.get('sharing');
    if (sharing !== 'true' && sharing !== 'false') redirect(`/tasks/${id}?msg=${failure}`);
    body = { sharing: sharing === 'true' };
  }
  if (action === 'vote') body.vote = Number(text(form,'vote'));
  if (action === 'review') body.decision = text(form, 'decision');
  const r = await api(`/tasks/${id}/${action}`, { method, body });
  redirect(`/tasks/${id}?msg=${r.ok ? success : failure}`);
}

export async function claimTask(form) { await transition(form, 'claim', 'claimed', 'taken'); }
export async function releaseTask(form) { await transition(form, 'release', 'released'); }
export async function cancelTask(form) { await transition(form, 'cancel', 'cancelled'); }
export async function appealTask(form) { await transition(form, 'appeal', 'appealed'); }
export async function disputeTask(form) { await transition(form, 'dispute', 'appealed'); }
export async function reviewTask(form) { await transition(form, 'review', 'reviewed'); }

export async function analyzePhoto(photoId) {
  await requireUser();
  const r = await api('/ai/analyze', { method: 'POST', body: { photoId } });
  return r.ok ? { ok: true, ...r.data } : { ok: false, error: r.data.error ?? 'failed' };
}

export async function publishTask(input) {
  await requireUser();
  const r = await api('/tasks', { method: 'POST', body: input });
  return r.ok ? { ok: true, id: r.data.id } : { ok: false, duplicate: r.data.duplicate, error: r.data.error ?? 'failed' };
}

export async function submitAfter(id, photoId, photoAlt) {
  await requireUser();
  if (!/^\d{1,9}$/.test(String(id))) return { ok: false, error: 'failed' };
  const r = await api(`/tasks/${id}/submit`, { method: 'POST', body: { photoId, photoAlt } });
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

export async function saveTip(form) {
  await requireUser();
  const id = idOf(form);
  const r = await api(id ? `/guide/${id}` : '/guide', { method: id ? 'PUT' : 'POST', body: { title: text(form, 'title'), body: text(form, 'body'), area: text(form, 'area') } });
  redirect(`/guide?msg=${r.ok ? 'tip_saved' : { invalid: 'invalid', full: 'tip_full' }[r.data.error] ?? 'tip_failed'}`);
}

export async function deleteTip(form) {
  await requireUser();
  const r = await api(`/guide/${idOf(form) ?? 0}`, { method: 'DELETE' });
  redirect(`/guide?msg=${r.ok ? 'tip_deleted' : 'tip_failed'}`);
}

export async function setPicture(target, photoId) {
  await requireUser();
  if (!['me', 'household'].includes(target)) return { ok: false };
  const r = await api(`/${target}/picture`, { method: 'PUT', body: { photoId } });
  // The picture also shows in the header and on the home page.
  if (r.ok) revalidatePath('/', 'layout');
  return { ok: r.ok };
}

export async function rotateCode() {
  await requireUser();
  const r = await api('/household/rotate-code', { method: 'POST' });
  redirect(`/settings?msg=${r.ok ? 'rotated' : 'failed'}`);
}

export async function leaveHome() {
  await requireUser();
  const r = await api('/household/leave', { method: 'POST' });
  redirect(r.ok ? `/join?mode=choose&left=${r.data.outcome}` : '/settings?msg=leave_failed');
}

export async function deleteHome() {
  await requireUser();
  const r = await api('/household', { method: 'DELETE' });
  redirect(r.ok ? '/join?mode=choose&left=deleted' : '/settings?msg=delete_home_failed');
}

export async function deleteAccount() {
  await requireUser();
  const r = await api('/me', { method: 'DELETE' });
  if (!r.ok) redirect('/join?mode=choose&error=delete_failed');
  await auth.signOut();
  redirect('/auth/sign-in?deleted=1');
}

// "Not in the flat": a date starts or extends it, an empty one ends it.
export async function setAway(form) {
  await requireUser();
  const until = text(form, 'until') || null;
  const back = text(form, 'back') === 'home' ? '/' : '/settings';
  const r = await api('/pilot/vacation', { method: 'POST', body: { until } });
  redirect(`${back}?msg=${r.ok ? (until ? 'away_on' : 'away_off') : 'away_failed'}`);
}

export async function voteTask(form) { await transition(form, 'vote', 'voted'); }
export async function shareTask(form) { await transition(form, 'share', 'updated', 'failed', 'PUT'); }
export async function joinTask(form) { await transition(form, 'join', 'updated'); }

export async function addNote(form) {
  await requireUser();
  const id = idOf(form);
  if (!id) redirect('/board');
  const r = await api(`/tasks/${id}/note`, { method: 'POST', body: { note: text(form, 'note') } });
  redirect(`/tasks/${id}?msg=${r.ok ? 'noted' : 'note_failed'}`);
}
export async function leaveTask(form) { await transition(form, 'leave', 'updated'); }

// Deleting a photo is the uploader's choice. The backend refuses while a chore that uses it is still open.
export async function deletePhoto(form) {
  await requireUser();
  const id = idOf(form);
  if (!id) redirect('/board');
  const photoId = text(form, 'photoId');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(photoId)) redirect(`/tasks/${id}?msg=failed`);
  const r = await api(`/photos/${photoId}`, { method: 'DELETE' });
  const msg = r.ok ? 'photo_deleted' : r.status === 409 ? 'photo_in_use' : 'failed';
  redirect(`/tasks/${id}?msg=${msg}`);
}

export async function readAlerts(form) {
  await requireUser();
  const r = await api('/alerts/read', { method: 'POST', body: { through: Number(text(form,'through')) } });
  redirect(r.ok ? '/' : '/?msg=failed');
}

export async function pilotAction(key,body){
  await requireUser();
  if(!['feedback','preferences','vacation','templates','swaps','push'].includes(key))return {ok:false};
  const r=await api('/pilot/'+key,{method:'POST',body});
  return {ok:r.ok,id:r.data.id,error:r.data.error};
}
