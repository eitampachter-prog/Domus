import { cache } from 'react';
import { redirect } from 'next/navigation';
import { api } from './api.js';
import { auth } from './auth.js';

export async function requireUser() {
  const { data } = await auth.getSession();
  if (!data?.user) redirect('/auth/sign-in');
  return data.user;
}

// The signed-in member, or a redirect to /join when the user has no household yet.
export const requireMe = cache(async () => {
  await requireUser();
  const { data } = await api('/me');
  if (!data.me) redirect('/join');
  return data.me;
});
