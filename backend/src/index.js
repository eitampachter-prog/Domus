import { serve } from '@hono/node-server';
import { neon } from '@neondatabase/serverless';
import { createAi } from './ai.js';
import { createApp } from './app.js';
import { createVerifier } from './auth.js';

const app = createApp({
  sql: neon(process.env.DATABASE_URL),
  verify: createVerifier({ jwksUrl: process.env.NEON_AUTH_JWKS_URL, issuer: process.env.AUTH_ISSUER }),
  ai: createAi(),
  allowSelfClaim: process.env.ALLOW_SELF_CLAIM === '1',
});

const port = Number(process.env.PORT ?? 4000);
// '::' accepts IPv4 and IPv6, which Railway's private network needs.
serve({ fetch: app.fetch, port, hostname: '::' }, () => console.log(`backend listening on ${port}`));
