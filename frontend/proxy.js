import { auth } from './lib/auth.js';

export default auth.middleware({ loginUrl: '/auth/sign-in', publicRoutes: ['/accessibility', '/privacy', '/welcome', '/demo', '/demo/index.html'] });

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|domus-192.png|domus-512.png|invite/).*)'],
};
