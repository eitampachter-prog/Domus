import { redirect } from 'next/navigation';
import { auth } from './auth.js';
import { getMemberByUser } from './db.js';

export async function requireUser() {
  const { data } = await auth.getSession();
  if (!data?.user) redirect('/auth/sign-in');
  return data.user;
}

// The acting member always comes from the session, never from the request body.
export async function requireMember() {
  const user = await requireUser();
  const member = await getMemberByUser(user.id);
  if (!member) redirect('/join');
  return member;
}
