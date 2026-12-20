import { createRemoteJWKSet, jwtVerify } from 'jose';

// Verifies the Neon Auth JWT sent by the frontend. The JWKS belongs to this project's
// auth instance, so a valid signature means this project's Neon Auth issued the token.
export function createVerifier({ jwksUrl, issuer }) {
  if (!jwksUrl) throw new Error('NEON_AUTH_JWKS_URL is not set');
  const keys = createRemoteJWKSet(new URL(jwksUrl));
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, { ...(issuer ? { issuer } : {}), algorithms: ['EdDSA'] });
    if (!payload.sub) throw new Error('token has no subject');
    return { id: String(payload.sub), name: payload.name };
  };
}
