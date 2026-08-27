import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import { config } from '../config';
import * as repo from '../db/repo';

export interface AuthRequest extends Request { user?: repo.UserRow; }

export const cookie = cookieParser();

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[config.cookieName];
    if (!token) return res.status(401).json({ error: 'unauthenticated' });
    const payload = jwt.verify(token, config.jwtSecret) as { sub: string };
    const user = await repo.getUserById(payload.sub);
    if (!user) return res.status(401).json({ error: 'unauthenticated' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'unauthenticated' });
  }
}

export function issueSession(res: Response, userId: string): void {
  const token = jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(config.cookieName, token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 86400_000 });
}
