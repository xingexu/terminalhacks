import { createHash, randomBytes } from 'node:crypto';
import { requireCondition as check } from '../../packages/runtime/memory.mjs';

export function registerGoogleAccount(app, store, { options, browserToken, setBrowserCookie, limitAttempts }) {
  const redirect = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4174/v1/auth/google/callback';
  const cookieOptions = '; HttpOnly; SameSite=Lax; Path=/v1/auth/google/callback' + (redirect.startsWith('https://') ? '; Secure' : '');
  const client = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;

  app.post('/v1/auth/google/start', options, async (req, reply) => {
    check(client && secret, 503, 'GOOGLE_UNAVAILABLE', 'Google sign-in is not configured yet. You can continue with email and password.');
    limitAttempts(req.ip);
    const state = randomBytes(32).toString('hex');
    const verifier = randomBytes(32).toString('base64url');
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({ client_id: client, redirect_uri: redirect, response_type: 'code',
      scope: 'openid email', state, code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url') }).toString();
    reply.header('Set-Cookie', 'ew_google=' + state + '.' + verifier + cookieOptions + '; Max-Age=600');
    return { ok: true, data: { url: url.href } };
  });

  app.get('/v1/auth/google/callback', async (req, reply) => {
    const pair = /(?:^|;\s*)ew_google=([a-f0-9]{64})\.([\w-]{43})(?:;|$)/.exec(req.headers.cookie || '');
    reply.header('Set-Cookie', 'ew_google=' + cookieOptions + '; Max-Age=0');
    reply.header('Referrer-Policy', 'no-referrer');
    if (!client || !secret || !pair || req.query.state !== pair[1] || typeof req.query.code !== 'string')
      return reply.redirect('/app?account=login&google=cancelled');
    try {
      const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(10000),
        body: new URLSearchParams({ grant_type: 'authorization_code', code: req.query.code, client_id: client,
          client_secret: secret, redirect_uri: redirect, code_verifier: pair[2] }) });
      if (!response.ok) throw new Error('Token exchange failed');
      const { access_token } = await response.json();
      if (!access_token) throw new Error('Missing access token');
      const identity = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { signal: AbortSignal.timeout(10000),
        headers: { Authorization: 'Bearer ' + access_token } });
      if (!identity.ok) throw new Error('Google identity unavailable');
      const { sub, email, email_verified } = await identity.json();
      if (typeof sub !== 'string' || !sub || typeof email !== 'string' || !email || email_verified !== true)
        throw new Error('Verified identity required');
      const session = store.googleSignIn(browserToken(req), sub, email.toLowerCase());
      setBrowserCookie(req, reply, session.token);
      return reply.redirect('/app?tour=0');
    } catch (error) {
      return reply.redirect('/app?account=login&google=' + (error.code === 'EMAIL_UNAVAILABLE' ? 'email' : 'failed'));
    }
  });
}
