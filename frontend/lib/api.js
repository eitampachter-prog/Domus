import { redirect } from 'next/navigation';
import { auth } from './auth.js';

// Calls the backend with the signed-in user's Neon Auth token. The frontend never touches
// the database; every rule is enforced by the backend.
export async function api(path, { method = 'GET', body, raw = false, recoverNetwork = false } = {}) {
  const { data } = await auth.token();
  if (!data?.token) redirect('/auth/sign-in');
  const headers = { authorization: `Bearer ${data.token}` };
  let payload = body;
  if (body !== undefined && !(body instanceof Uint8Array)) {
    payload = JSON.stringify(body);
    headers['content-type'] = 'application/json';
  }
  const res = await fetch(`${process.env.BACKEND_URL}/api${path}`, { method, headers, body: payload, cache: 'no-store' }).catch((error) => {
    if (!recoverNetwork) throw error;
    return Response.json({ error: 'unavailable' }, { status: 503 });
  });
  if (res.status === 401) redirect('/auth/sign-in');
  if (res.status === 403 && (await res.clone().json().catch(() => null))?.error === 'suspended') redirect('/suspended');
  if (raw) return res;
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
}
