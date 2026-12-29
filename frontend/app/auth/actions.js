'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '../../lib/auth.js';

const text = (form, key) => String(form.get(key) ?? '').trim();

// The address waiting for its code is kept in a short-lived cookie, never in the URL.
const PENDING = 'domus-verify';
const remember = async (email) => (await cookies()).set(PENDING, email, { httpOnly: true, secure: true, sameSite: 'lax', path: '/auth', maxAge: 30 * 60 });

function message(error, fallback) {
  if (error.status === 429) return 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות.';
  return fallback;
}

export async function signIn(_previous, form) {
  const email = text(form, 'email');
  const { error } = await auth.signIn.email({ email, password: String(form.get('password')) });
  if (error?.code === 'EMAIL_NOT_VERIFIED' || error?.status === 403) {
    // Signing in sends a fresh code, so the person can finish verifying right away.
    await remember(email);
    redirect('/auth/verify-email');
  }
  if (error) return { email, error: message(error, 'האימייל או הסיסמה שגויים.') };
  redirect('/');
}

export async function signUp(_previous, form) {
  const email = text(form, 'email');
  const name = text(form, 'name');
  const password = String(form.get('password'));
  if (password.length < 8) return { email, name, error: 'הסיסמה צריכה להכיל לפחות 8 תווים.' };
  if (password !== String(form.get('confirm'))) return { email, name, error: 'שתי הסיסמאות לא זהות.' };
  const { data, error } = await auth.signUp.email({ email, name, password });
  if (error) return { email, name, error: message(error, 'ההרשמה לא הצליחה. ייתכן שכבר יש חשבון עם האימייל הזה.') };
  if (!data?.token) {
    // Verification is required: no session until the code from the email is entered.
    await remember(email);
    redirect('/auth/verify-email');
  }
  redirect('/join');
}

export async function signOut() {
  await auth.signOut();
  redirect('/auth/sign-in');
}

export async function verifyEmail(_previous, form) {
  const email = (await cookies()).get(PENDING)?.value;
  if (!email) redirect('/auth/sign-in');
  const otp = text(form, 'code').replace(/\s/g, '');
  if (!/^\d{4,8}$/.test(otp)) return { error: 'הקוד כולל ספרות בלבד, כמו שמופיע במייל.' };
  const { data, error } = await auth.emailOtp.verifyEmail({ email, otp });
  if (error) return { error: message(error, 'הקוד שגוי או שפג תוקפו. אפשר לבקש קוד חדש.') };
  (await cookies()).delete({ name: PENDING, path: '/auth' });
  // With auto sign-in the session already exists; otherwise the person signs in once more.
  redirect(data?.token ? '/join' : '/auth/sign-in?verified=1');
}

export async function resendCode() {
  const email = (await cookies()).get(PENDING)?.value;
  if (!email) redirect('/auth/sign-in');
  const { error } = await auth.emailOtp.sendVerificationOtp({ email, type: 'email-verification' });
  redirect('/auth/verify-email?' + (error ? 'resend=failed' : 'resend=sent'));
}

// Forgotten password: a code goes to the address, and with it a new password signs the person in.
const RESET = 'domus-reset';
const forgetReset = async () => (await cookies()).delete({ name: RESET, path: '/auth' });

export async function requestResetCode(previous, form) {
  // The "send again" button posts the form directly, so it arrives as the only argument.
  const data = form ?? previous;
  const email = text(data, 'email');
  // The provider answers the same way for unknown addresses, so nobody can probe who is registered.
  const { error } = await auth.emailOtp.sendVerificationOtp({ email, type: 'forget-password' });
  if (error && form) return { email, error: message(error, 'לא הצלחנו לשלוח קוד. יש לבדוק את הכתובת ולנסות שוב.') };
  if (error) redirect('/auth/forgot-password?sent=failed');
  (await cookies()).set(RESET, email, { httpOnly: true, secure: true, sameSite: 'lax', path: '/auth', maxAge: 30 * 60 });
  redirect('/auth/forgot-password' + (data.get('again') ? '?sent=again' : ''));
}

export async function resetPassword(_previous, form) {
  const email = (await cookies()).get(RESET)?.value;
  if (!email) redirect('/auth/forgot-password');
  const code = text(form, 'code').replace(/\s/g, '');
  const password = String(form.get('password'));
  if (!/^\d{4,8}$/.test(code)) return { error: 'הקוד כולל ספרות בלבד, כמו שמופיע במייל.' };
  if (password.length < 8) return { code, error: 'הסיסמה צריכה להכיל לפחות 8 תווים.' };
  if (password !== String(form.get('confirm'))) return { code, error: 'שתי הסיסמאות לא זהות.' };
  const { error } = await auth.emailOtp.resetPassword({ email, otp: code, password });
  if (error) return { error: message(error, 'לא הצלחנו להחליף סיסמה. ייתכן שהקוד שגוי או שפג תוקפו, ואפשר לבקש קוד חדש.') };
  await forgetReset();
  const signedIn = await auth.signIn.email({ email, password });
  redirect(signedIn.error ? '/auth/sign-in?reset=1' : '/');
}

export async function restartReset() {
  await forgetReset();
  redirect('/auth/forgot-password');
}
