import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET || randomBytes(32).toString('hex');
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || randomBytes(32).toString('hex');

export interface AuthPayload {
  userId: string;
  email: string;
  role: string;
  companyId: string;
  sessionId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function signToken(payload: AuthPayload, expiresIn: string | number = '24h'): string {
  return jwt.sign(payload as object, JWT_SECRET, { expiresIn: expiresIn as any });
}

export function signRefreshToken(payload: { userId: string; email: string }, expiresIn: string | number = '7d'): string {
  return jwt.sign(payload as object, JWT_REFRESH_SECRET, { expiresIn: expiresIn as any });
}

export function verifyToken(token: string): AuthPayload {
  return jwt.verify(token, JWT_SECRET) as AuthPayload;
}

export function verifyRefreshToken(token: string): { userId: string; email: string } {
  return jwt.verify(token, JWT_REFRESH_SECRET) as { userId: string; email: string };
}

function extractToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7);
  if (req.query.token && typeof req.query.token === 'string') return req.query.token;
  return null;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ success: false, error: 'Token manquant' });
      return;
    }
    req.user = verifyToken(token);
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Token invalide ou expiré' });
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const token = extractToken(req);
    if (token) req.user = verifyToken(token);
  } catch { /* ignore invalid token */ }
  next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Non authentifié' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ success: false, error: 'Accès refusé' });
      return;
    }
    next();
  };
}
