import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import crypto from 'crypto';
import { getDatabase } from '../database';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../middleware/validate';
import { dispatchEvent, isValidEvent, VALID_EVENTS, fireWebhook } from '../services/webhook';

const router = Router();

// GET /api/v1/webhooks — list subscriptions
router.get('/api/v1/webhooks', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const rows = db.prepare('SELECT * FROM webhooks WHERE company_id = ? ORDER BY created_at DESC').all(req.user!.companyId);
  res.json({ success: true, data: rows, total: (rows as any[]).length });
}));

// POST /api/v1/webhooks — create subscription
router.post('/api/v1/webhooks', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { url, events, active } = req.body;
  if (!url) return res.status(400).json({ success: false, error: 'URL requise' });
  if (!events || !Array.isArray(events) || events.length === 0) {
    return res.status(400).json({ success: false, error: 'Au moins un événement requis' });
  }
  for (const e of events) {
    if (!isValidEvent(e)) return res.status(400).json({ success: false, error: `Événement invalide: ${e}` });
  }

  const id = uuid();
  const secret = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO webhooks (id, company_id, url, events, secret, active) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, req.user!.companyId, url, JSON.stringify(events), secret, active !== false ? 1 : 0);

  const created = db.prepare('SELECT * FROM webhooks WHERE id = ?').get(id);
  res.status(201).json({ success: true, data: created });
}));

// PUT /api/v1/webhooks/:id — update subscription
router.put('/api/v1/webhooks/:id', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const existing = db.prepare('SELECT * FROM webhooks WHERE id = ? AND company_id = ?').get(req.params.id, req.user!.companyId) as any;
  if (!existing) return res.status(404).json({ success: false, error: 'Webhook introuvable' });

  const { url, events, active } = req.body;

  if (events !== undefined) {
    if (!Array.isArray(events) || events.length === 0) {
      return res.status(400).json({ success: false, error: 'Au moins un événement requis' });
    }
    for (const e of events) {
      if (!isValidEvent(e)) return res.status(400).json({ success: false, error: `Événement invalide: ${e}` });
    }
  }

  db.prepare('UPDATE webhooks SET url = COALESCE(?, url), events = COALESCE(?, events), active = COALESCE(?, active), updated_at = datetime(\'now\') WHERE id = ?')
    .run(url || null, events ? JSON.stringify(events) : null, active !== undefined ? (active ? 1 : 0) : null, req.params.id);

  const updated = db.prepare('SELECT * FROM webhooks WHERE id = ?').get(req.params.id);
  res.json({ success: true, data: updated });
}));

// DELETE /api/v1/webhooks/:id
router.delete('/api/v1/webhooks/:id', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const existing = db.prepare('SELECT * FROM webhooks WHERE id = ? AND company_id = ?').get(req.params.id, req.user!.companyId);
  if (!existing) return res.status(404).json({ success: false, error: 'Webhook introuvable' });
  db.prepare('DELETE FROM webhooks WHERE id = ?').run(req.params.id);
  res.json({ success: true, data: existing });
}));

// POST /api/v1/webhooks/:id/test — test a webhook
router.post('/api/v1/webhooks/:id/test', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const webhook = db.prepare('SELECT * FROM webhooks WHERE id = ? AND company_id = ?').get(req.params.id, req.user!.companyId) as any;
  if (!webhook) return res.status(404).json({ success: false, error: 'Webhook introuvable' });

  const result = await fireWebhook(webhook, 'test.ping', {
    message: 'Ceci est un test de validation de webhook',
    company_id: req.user!.companyId,
    timestamp: new Date().toISOString(),
  });

  if (result.success) {
    res.json({ success: true, data: { status: result.status, message: 'Webhook testé avec succès' } });
  } else {
    res.status(400).json({ success: false, error: result.error || 'Échec de la livraison' });
  }
}));

// GET /api/v1/webhooks/logs — delivery logs
router.get('/api/v1/webhooks/logs', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { limit, offset } = req.query;
  const webhookIds = db.prepare('SELECT id FROM webhooks WHERE company_id = ?').all(req.user!.companyId).map((r: any) => r.id);
  if (webhookIds.length === 0) return res.json({ success: true, data: [], total: 0 });

  const placeholders = webhookIds.map(() => '?').join(',');
  let sql = `SELECT * FROM webhook_logs WHERE webhook_id IN (${placeholders}) ORDER BY created_at DESC`;
  const params: any[] = [...webhookIds];
  if (limit) { sql += ' LIMIT ?'; params.push(Number(limit)); }
  if (offset) { sql += ' OFFSET ?'; params.push(Number(offset)); }

  const rows = db.prepare(sql).all(...params);
  const countSql = `SELECT COUNT(*) as c FROM webhook_logs WHERE webhook_id IN (${placeholders})`;
  const total = (db.prepare(countSql).get(...webhookIds) as any).c;

  res.json({ success: true, data: rows, total });
}));

// GET /api/v1/webhooks/events — list available events
router.get('/api/v1/webhooks/events', (_req: Request, res: Response) => {
  res.json({ success: true, data: VALID_EVENTS });
});

export default router;
