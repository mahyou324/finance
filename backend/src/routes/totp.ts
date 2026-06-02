import { Router, Request, Response } from 'express';
import speakeasy from 'speakeasy';
import { v4 as uuid } from 'uuid';
import { getDatabase } from '../database';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../middleware/validate';

const router = Router();

// POST /api/v1/auth/2fa/setup — generate TOTP secret + QR URI
router.post('/api/v1/auth/2fa/setup', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const userId = req.user!.userId;

  // Check if 2FA already enabled
  const existing = db.prepare('SELECT * FROM user_totp WHERE user_id = ? AND enabled = 1').get(userId);
  if (existing) {
    return res.status(400).json({ success: false, error: '2FA déjà activé. Désactivez-le d\'abord pour reconfigurer.' });
  }

  const secret = speakeasy.generateSecret({
    name: `Forsa Finance (${req.user!.email})`,
    issuer: 'Forsa Finance',
  });

  // Upsert the secret (store even if not yet verified)
  const existingSecret = db.prepare('SELECT id FROM user_totp WHERE user_id = ?').get(userId) as any;
  if (existingSecret) {
    db.prepare('UPDATE user_totp SET secret = ?, otpauth_url = ?, enabled = 0, updated_at = datetime(\'now\') WHERE user_id = ?')
      .run(secret.base32, secret.otpauth_url || '', userId);
  } else {
    db.prepare('INSERT INTO user_totp (id, user_id, secret, otpauth_url) VALUES (?, ?, ?, ?)')
      .run(uuid(), userId, secret.base32, secret.otpauth_url || '');
  }

  res.json({
    success: true,
    data: {
      secret: secret.base32,
      otpauth_url: secret.otpauth_url,
      qr_code: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(secret.otpauth_url || '')}`,
    }
  });
}));

// POST /api/v1/auth/2fa/verify — verify TOTP code and enable 2FA
router.post('/api/v1/auth/2fa/verify', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const userId = req.user!.userId;
  const { token } = req.body;
  if (!token) return res.status(400).json({ success: false, error: 'Code TOTP requis' });

  const record = db.prepare('SELECT * FROM user_totp WHERE user_id = ?').get(userId) as any;
  if (!record) return res.status(400).json({ success: false, error: 'Aucun secret TOTP trouvé. Lancez d\'abord /setup.' });

  const verified = speakeasy.totp.verify({
    secret: record.secret,
    encoding: 'base32',
    token: String(token),
    window: 1,
  });

  if (!verified) {
    return res.status(400).json({ success: false, error: 'Code invalide. Vérifiez l\'heure de votre appareil.' });
  }

  db.prepare('UPDATE user_totp SET enabled = 1, verified_at = datetime(\'now\') WHERE user_id = ?').run(userId);
  db.prepare('UPDATE users SET totp_enabled = 1 WHERE id = ?').run(userId);

  res.json({ success: true, data: { message: '2FA activé avec succès' } });
}));

// POST /api/v1/auth/2fa/disable — disable 2FA (requires password)
router.post('/api/v1/auth/2fa/disable', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const userId = req.user!.userId;
  const { password } = req.body;
  if (!password) return res.status(400).json({ success: false, error: 'Mot de passe requis' });

  const bcrypt = require('bcryptjs');
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as any;
  if (!user) return res.status(404).json({ success: false, error: 'Utilisateur introuvable' });

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) return res.status(403).json({ success: false, error: 'Mot de passe incorrect' });

  db.prepare('UPDATE user_totp SET enabled = 0, secret = \'\', otpauth_url = \'\', updated_at = datetime(\'now\') WHERE user_id = ?').run(userId);
  db.prepare('UPDATE users SET totp_enabled = 0 WHERE id = ?').run(userId);

  res.json({ success: true, data: { message: '2FA désactivé' } });
}));

// POST /api/v1/auth/2fa/validate — validate 2FA during login (called after password check)
router.post('/api/v1/auth/2fa/validate', asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { userId, token } = req.body;
  if (!userId || !token) return res.status(400).json({ success: false, error: 'userId et token requis' });

  const record = db.prepare('SELECT * FROM user_totp WHERE user_id = ? AND enabled = 1').get(userId) as any;
  if (!record) return res.status(400).json({ success: false, error: '2FA non configuré' });

  const verified = speakeasy.totp.verify({
    secret: record.secret,
    encoding: 'base32',
    token: String(token),
    window: 1,
  });

  if (!verified) return res.status(401).json({ success: false, error: 'Code 2FA invalide' });

  res.json({ success: true, data: { message: '2FA validé' } });
}));

// GET /api/v1/auth/2fa/status — check if user has 2FA enabled
router.get('/api/v1/auth/2fa/status', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const userId = req.user!.userId;
  const record = db.prepare('SELECT enabled, verified_at, updated_at FROM user_totp WHERE user_id = ?').get(userId) as any;
  res.json({
    success: true,
    data: {
      enabled: record?.enabled === 1,
      hasSecret: !!record,
      verifiedAt: record?.verified_at || null,
      updatedAt: record?.updated_at || null,
    }
  });
}));

export default router;
