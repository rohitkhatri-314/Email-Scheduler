import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { config } from '../config';
import * as repo from '../db/repo';
import { requireAuth, issueSession, AuthRequest } from '../middleware/auth';

export const authRouter = Router();

const redirectUri = () => `${config.backendPublicUrl}/api/auth/google/callback`;

authRouter.get('/google', (_req, res) => {
  if (!config.googleClientId) return res.status(501).json({ error: 'Google OAuth not configured' });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', config.googleClientId);
  url.searchParams.set('redirect_uri', redirectUri());
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('prompt', 'select_account');
  res.redirect(url.toString());
});

authRouter.get('/google/callback', async (req, res, next) => {
  try {
    const code = req.query.code as string;
    if (!code) return res.status(400).json({ error: 'missing code' });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, redirect_uri: redirectUri(), grant_type: 'authorization_code',
        client_id: config.googleClientId, client_secret: config.googleClientSecret,
      }),
    });
    if (!tokenRes.ok) throw new Error(`token exchange failed (${tokenRes.status})`);
    const tokens = (await tokenRes.json()) as { access_token: string };

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileRes.ok) throw new Error('userinfo failed');
    const profile = (await profileRes.json()) as { email: string; name?: string; picture?: string };

    const user = await repo.upsertGoogleUser({ email: profile.email, name: profile.name || profile.email, picture: profile.picture || null });
    issueSession(res, user.id);
    res.redirect(config.frontendUrl);
  } catch (e) { next(e); }
});

/** Optional email/password fallback (the Figma form). Disable in prod via env. */
authRouter.post('/login', async (req, res, next) => {
  try {
    if (!config.allowPasswordLogin) return res.status(403).json({ error: 'password login disabled' });
    const { email, password } = req.body || {};
    const user = email ? await repo.getUserByEmail(String(email).toLowerCase()) : undefined;
    if (!user?.password_hash || !bcrypt.compareSync(String(password || ''), user.password_hash))
      return res.status(401).json({ error: 'invalid credentials' });
    issueSession(res, user.id);
    res.json({ user: publicUser(user) });
  } catch (e) { next(e); }
});

authRouter.get('/me', requireAuth, (req: AuthRequest, res) => res.json({ user: publicUser(req.user!) }));

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(config.cookieName, { path: '/' });
  res.json({ ok: true });
});

export const publicUser = (u: repo.UserRow) => ({ id: u.id, name: u.name, email: u.email, avatarUrl: u.avatar_url });
