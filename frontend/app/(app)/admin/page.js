import { notFound } from 'next/navigation';
import { api } from '../../../lib/api.js';
import Console from './Console.js';
import './console.css';

export const dynamic = 'force-dynamic';

async function request(days, change) {
  'use server';
  if (![7,30,60].includes(days)) return null;
  if (change) {
    if (!['suspend','restore','demand','resolve','budget','close','switch'].includes(change.action)) return null;
    const r = await api('/admin/' + change.action, {method:'POST',body:change});
    if (!r.ok) return null;
  }
  const r = await api('/admin?days='+days);
  return r.ok ? r.data : null;
}

export default async function Admin() {
  const initial = await request(30);
  if (!initial) notFound();
  return <Console initial={initial} request={request} />;
}
