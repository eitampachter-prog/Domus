'use server';

import { redirect } from 'next/navigation';
import { auth } from '../../lib/auth.js';

const text = (form, key) => String(form.get(key) ?? '').trim();

function message(error, fallback) {
  if (error.status === 429) return 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.';
  return fallback;
}

export async function signIn(_previous, form) {
  const email = text(form, 'email');
  const { error } = await auth.signIn.email({ email, password: String(form.get('password')) });
  if (error) return { email, error: message(error, 'האימייל או הסיסמה שגויים.') };
  redirect('/');
}

export async function signUp(_previous, form) {
  const email = text(form, 'email');
  const name = text(form, 'name');
  const password = String(form.get('password'));
  if (password.length < 8) return { email, name, error: 'הסיסמה צריכה להכיל לפחות 8 תווים.' };
  if (password !== String(form.get('confirm'))) return { email, name, error: 'שתי הסיסמאות לא זהות.' };
  const { error } = await auth.signUp.email({ email, name, password });
  if (error) return { email, name, error: message(error, 'ההרשמה לא הצליחה. ייתכן שכבר יש חשבון עם האימייל הזה.') };
  redirect('/join');
}

export async function signOut() {
  await auth.signOut();
  redirect('/auth/sign-in');
}
