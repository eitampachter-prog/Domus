import { NextResponse } from 'next/server';
import { rememberInvite } from './lib/invite.js';
import { auth } from './lib/auth.js';

const authenticate = auth.middleware({ loginUrl: '/auth/sign-in', publicRoutes: ['/accessibility', '/privacy', '/welcome', '/demo', '/demo/index.html'] });

export default function proxy(request, event) {
  const url = request.nextUrl;
  if (request.method === 'GET' && url.pathname === '/join' && url.searchParams.has('code')) {
    const code = url.searchParams.get('code').trim().toUpperCase();
    const destination = url.clone();
    destination.searchParams.delete('code');
    destination.searchParams.delete('mode');
    const validFormat = /^[A-Z0-9]{1,20}$/.test(code);
    if (!validFormat) {
      destination.searchParams.set('mode', 'code');
      destination.searchParams.set('error', 'bad_code');
    }
    const response = NextResponse.redirect(destination, 303);
    response.headers.set('Cache-Control', 'no-store');
    if (validFormat) rememberInvite(response, code);
    return response;
  }
  return authenticate(request, event);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|domus-192.png|domus-512.png|invite/).*)'],
};
