'use server';

import { createHash, timingSafeEqual } from 'node:crypto';
import { redirect } from 'next/navigation';
import { createMember, linkMember } from '../../lib/db.js';
import { requireUser } from '../../lib/session.js';

const hash = (value) => createHash('sha256').update(value).digest();

export async function joinHome(form) {
  const user = await requireUser();
  const expected = process.env.INVITE_CODE;
  const given = String(form.get('code') ?? '').trim();
  if (!expected || !timingSafeEqual(hash(given), hash(expected))) redirect('/join?error=code');

  const choice = String(form.get('member'));
  const ok = choice === 'new' ? await createMember(user.id, user.name) : await linkMember(user.id, choice);
  redirect(ok ? '/' : '/join?error=taken');
}
