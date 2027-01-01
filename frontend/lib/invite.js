export function rememberInvite(response, code) {
  response.cookies.set('domus-invite', code, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax', path: '/join', maxAge: 1800,
  });
}
