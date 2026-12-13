'use server';

import { redirect } from 'next/navigation';
import { claimTask, completeTask, publishTask, releaseTask } from '../lib/db.js';
import { requireMember } from '../lib/session.js';

const back = (message) => redirect(`/?msg=${message}`);

export async function publish(form) {
  const member = await requireMember();
  const ok = await publishTask({
    member: member.id,
    title: form.get('title'),
    category: form.get('category'),
    complexity: form.get('complexity'),
  });
  back(ok ? 'published' : 'invalid');
}

async function onTask(form, action, success, failure) {
  const member = await requireMember();
  const ok = await action(Number(form.get('id')), member.id);
  back(ok ? success : failure);
}

export async function claim(form) {
  await onTask(form, claimTask, 'claimed', 'taken');
}

export async function release(form) {
  await onTask(form, releaseTask, 'released', 'failed');
}

export async function complete(form) {
  await onTask(form, completeTask, 'completed', 'failed');
}
