import { api } from '../../lib/api.js';

const MAX = 2 * 1024 * 1024;

// The browser uploads here; the frontend forwards the bytes to the backend with the user's token.
export async function POST(request) {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== request.headers.get('host')) return Response.json({ error: 'forbidden' }, { status: 403 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX) return Response.json({ error: 'too_large' }, { status: 413 });
  const res = await api('/photos', { method: 'POST', body: bytes, raw: true, recoverNetwork: true });
  return Response.json(await res.json().catch(() => ({ error: 'failed' })), { status: res.status });
}
