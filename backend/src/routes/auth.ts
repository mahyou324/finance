import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuid } from 'uuid';
import { getDatabase } from '../database';
import { signToken, signRefreshToken, verifyRefreshToken } from '../middleware/auth';
import { validate } from '../middleware/validate';

import { randomBytes } from 'crypto';
const JWT_SECRET = process.env.JWT_SECRET || randomBytes(32).toString('hex');

const router = Router();

// POST /api/v1/auth/register
router.post('/api/v1/auth/register', validate([
  { field: 'email', type: 'email', required: true },
  { field: 'password', type: 'string', required: true, min: 6 },
  { field: 'full_name', type: 'string', required: true },
]), (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { email, password, full_name, company_name } = req.body;

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ success: false, error: 'Email déjà utilisé' });

    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);
    const id = uuid();
    const companyId = uuid();
    const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as any).c;
    const role = userCount === 0 ? 'super_admin' : 'employee';

    db.prepare(`INSERT INTO companies (id, name) VALUES (?, ?)`).run(companyId, company_name || email);
    db.prepare(`INSERT INTO users (id, company_id, username, email, password_hash, salt, role, full_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, companyId, email, email, hash, salt, role, full_name);

    const payload = { userId: id, email, role, companyId };
    const token = signToken(payload, '24h');
    const refreshToken = signRefreshToken({ userId: id, email }, '7d');
    const refreshId = uuid();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO refresh_tokens (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)').run(refreshId, id, refreshToken, expiresAt);

    res.status(201).json({
      success: true,
      data: { user: { id, email, role, full_name, company_id: companyId }, token, refreshToken }
    });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/v1/auth/login
router.post('/api/v1/auth/login', validate([
  { field: 'email', type: 'email', required: true },
  { field: 'password', type: 'string', required: true },
]), (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
    if (!user) return res.status(401).json({ success: false, error: 'Identifiants invalides' });
    if (!user.active) return res.status(403).json({ success: false, error: 'Compte désactivé' });

    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) return res.status(401).json({ success: false, error: 'Identifiants invalides' });

    // Check 2FA — return userId to allow second factor validation
    if (user.totp_enabled) {
      return res.json({
        success: true,
        data: { requires2fa: true, userId: user.id, email: user.email }
      });
    }

    const payload = { userId: user.id, email: user.email, role: user.role, companyId: user.company_id || '' };
    const token = signToken(payload, '24h');
    const refreshToken = signRefreshToken({ userId: user.id, email: user.email }, '7d');
    const refreshId = uuid();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO refresh_tokens (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)').run(refreshId, user.id, refreshToken, expiresAt);
    db.prepare('UPDATE users SET last_login = datetime(\'now\') WHERE id = ?').run(user.id);

    res.json({
      success: true,
      data: { user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name, company_id: user.company_id }, token, refreshToken }
    });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/v1/auth/refresh
router.post('/api/v1/auth/refresh', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, error: 'Refresh token requis' });

    const stored = db.prepare('SELECT * FROM refresh_tokens WHERE token = ? AND revoked = 0').get(refreshToken) as any;
    if (!stored) return res.status(401).json({ success: false, error: 'Refresh token invalide' });
    if (new Date(stored.expires_at) < new Date()) {
      db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?').run(stored.id);
      return res.status(401).json({ success: false, error: 'Refresh token expiré' });
    }

    const decoded = verifyRefreshToken(refreshToken);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.userId) as any;
    if (!user) return res.status(401).json({ success: false, error: 'Utilisateur introuvable' });

    const payload = { userId: user.id, email: user.email, role: user.role, companyId: user.company_id || '' };
    const newToken = signToken(payload, '24h');
    const newRefreshToken = signRefreshToken({ userId: user.id, email: user.email }, '7d');

    db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?').run(stored.id);
    const newId = uuid();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO refresh_tokens (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)').run(newId, user.id, newRefreshToken, expiresAt);

    res.json({ success: true, data: { token: newToken, refreshToken: newRefreshToken } });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// POST /api/v1/auth/logout
router.post('/api/v1/auth/logout', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const { refreshToken } = req.body;
    if (refreshToken) {
      db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token = ?').run(refreshToken);
    }
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/v1/auth/me
router.get('/api/v1/auth/me', (req: Request, res: Response) => {
  try {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Non authentifié' });
    }
    const db = getDatabase();
    const { verifyToken: verify } = require('../middleware/auth');
    const decoded = verify(auth.slice(7));
    const user = db.prepare('SELECT id, email, role, full_name, company_id, active, last_login FROM users WHERE id = ?').get(decoded.userId) as any;
    if (!user) return res.status(404).json({ success: false, error: 'Utilisateur introuvable' });
    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(user.company_id);
    res.json({ success: true, data: { user, company } });
  } catch {
    res.status(401).json({ success: false, error: 'Token invalide' });
  }
});

export default router;
