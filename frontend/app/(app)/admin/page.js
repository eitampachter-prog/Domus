import { cache } from 'react';
import { notFound } from 'next/navigation';
import { api } from '../../../lib/api.js';
import Console from './Console.js';
import './console.css';

export const dynamic = 'force-dynamic';

async function request(days, change) {
  'use server';
  if (![7,30,60].includes(days)) return null;
  if (change) {
    if (!['suspend','restore','demand','resolve','budget','close','switch','login-removed'].includes(change.action)) return null;
    const r = await api('/admin/' + change.action, {method:'POST',body:change});
    if (!r.ok) return null;
  }
  const r = await api('/admin?days='+days);
  return r.ok ? r.data : null;
}

const load = cache(() => api('/admin?days=30'));

export const generateMetadata = async () => {
  const r = await load();
  return { title: r.ok ? 'ניהול המערכת' : r.status >= 500 ? undefined : 'העמוד לא נמצא' };
};

export default async function Admin() {
  const r = await load();
  if (r.status >= 500) throw new Error('backend unavailable');
  if (!r.ok) notFound();
  return <Console initial={r.data} request={request} />;
}
