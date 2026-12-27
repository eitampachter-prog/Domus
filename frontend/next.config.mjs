import { fileURLToPath } from 'node:url';
import nextEnv from '@next/env';

// Local development shares the repository-root .env.local with the backend.
// On Railway there is no such file and the service variables are used instead.
nextEnv.loadEnvConfig(fileURLToPath(new URL('..', import.meta.url)), process.env.NODE_ENV !== 'production', console, true);

export default {
  poweredByHeader: false,
  async redirects() {
    return [{ source: '/demo', destination: '/demo/index.html', permanent: false }];
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
    ] }];
  },
};
