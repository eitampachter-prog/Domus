import { api } from '../../../lib/api.js';

export async function GET(_request, { params }) {
  const { id } = await params;
  const res = await api(`/photos/${encodeURIComponent(id)}`, { raw: true });
  if (!res.ok) return new Response(null, { status: res.status });
  return new Response(res.body, { headers: {
    'content-type': res.headers.get('content-type'), 'cache-control': 'private, max-age=300',
    'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
  } });
}
