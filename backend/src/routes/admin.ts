import { Router, Request, Response } from 'express';
import { getDatabase } from '../database';
import { requireAuth, requireRole } from '../middleware/auth';
import { asyncHandler } from '../middleware/validate';

const router = Router();

// GET /api/v1/admin/stats — admin dashboard stats (super_admin only)
router.get('/api/v1/admin/stats', requireAuth, requireRole('super_admin'), asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();

  const companyCount = (db.prepare('SELECT COUNT(DISTINCT company_id) as c FROM users WHERE company_id != \'\'').get() as any).c;
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as any).c;
  const activeSessions = (db.prepare('SELECT COUNT(*) as c FROM sessions WHERE expires_at > datetime(\'now\')').get() as any).c;
  const emailSent = (db.prepare("SELECT COUNT(*) as c FROM email_logs WHERE status = 'sent'").get() as any).c;
  const emailFailed = (db.prepare("SELECT COUNT(*) as c FROM email_logs WHERE status = 'failed'").get() as any).c;
  const webhookCount = (db.prepare('SELECT COUNT(*) as c FROM webhooks WHERE active = 1').get() as any).c;
  const uploadCount = (db.prepare('SELECT COUNT(*) as c FROM uploads').get() as any).c;
  const uploadSize = (db.prepare('SELECT COALESCE(SUM(size), 0) as t FROM uploads').get() as any).t;
  const totalRecords = (db.prepare("SELECT SUM(c) as t FROM (SELECT COUNT(*) as c FROM employees UNION ALL SELECT COUNT(*) FROM clients UNION ALL SELECT COUNT(*) FROM suppliers UNION ALL SELECT COUNT(*) FROM products UNION ALL SELECT COUNT(*) FROM invoices UNION ALL SELECT COUNT(*) FROM payslips UNION ALL SELECT COUNT(*) FROM journal_entries)").get() as any).t;
  const activeToday = (db.prepare("SELECT COUNT(*) as c FROM audit_logs WHERE created_at > datetime('now', '-24 hours')").get() as any).c;
  const dbSize = (db.prepare("SELECT page_count * page_size as size FROM pragma_page_count, pragma_page_size").get() as any);

  res.json({
    success: true,
    data: {
      companies: companyCount,
      users: userCount,
      activeSessions,
      emailsSent: emailSent,
      emailsFailed: emailFailed,
      activeWebhooks: webhookCount,
      totalUploads: uploadCount,
      totalUploadSize: uploadSize,
      totalRecords,
      activeToday,
      dbSize: dbSize?.size || 0,
    }
  });
}));

// GET /api/v1/admin/audit-logs — full audit log (super_admin)
router.get('/api/v1/admin/audit-logs', requireAuth, requireRole('super_admin'), asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { search, limit, offset, action, table_name, days } = req.query;
  let sql = 'SELECT * FROM audit_logs WHERE 1=1';
  const params: any[] = [];

  if (search) {
    sql += ' AND (user_name LIKE ? OR action LIKE ? OR table_name LIKE ?)';
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  if (action) { sql += ' AND action = ?'; params.push(action); }
  if (table_name) { sql += ' AND table_name = ?'; params.push(table_name); }
  if (days) { sql += ` AND created_at > datetime('now', '-' || ? || ' days')`; params.push(Number(days)); }

  const countResult = db.prepare(sql.replace('SELECT *', 'SELECT COUNT(*) as c')).get(...params) as any;
  const total = countResult?.c || 0;

  sql += ' ORDER BY created_at DESC';
  if (limit) { sql += ' LIMIT ?'; params.push(Number(limit)); }
  if (offset) { sql += ' OFFSET ?'; params.push(Number(offset)); }

  const rows = db.prepare(sql).all(...params);
  res.json({ success: true, data: rows, total });
}));

// GET /api/v1/admin/audit-actions — list distinct audit actions (for filter)
router.get('/api/v1/admin/audit-actions', requireAuth, requireRole('super_admin'), asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const actions = db.prepare('SELECT DISTINCT action FROM audit_logs ORDER BY action').all();
  const tables = db.prepare("SELECT DISTINCT table_name FROM audit_logs WHERE table_name != '' ORDER BY table_name").all();
  res.json({ success: true, data: { actions: actions.map((a: any) => a.action), tables: tables.map((t: any) => t.table_name) } });
}));

// GET /api/v1/admin/system-health — system health check
router.get('/api/v1/admin/system-health', requireAuth, requireRole('super_admin'), asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const checks = [];

  // DB integrity
  try {
    const integrity = db.prepare('PRAGMA integrity_check').get() as any;
    checks.push({ check: 'db_integrity', status: integrity?.['integrity_check'] === 'ok' ? 'ok' : 'error', detail: integrity?.['integrity_check'] });
  } catch (e: any) {
    checks.push({ check: 'db_integrity', status: 'error', detail: e.message });
  }

  // Sessions cleanup
  const staleSessions = (db.prepare("SELECT COUNT(*) as c FROM sessions WHERE expires_at < datetime('now')").get() as any).c;
  checks.push({ check: 'stale_sessions', status: staleSessions < 100 ? 'ok' : 'warning', detail: `${staleSessions} sessions expirées` });

  // Refresh tokens cleanup
  const staleTokens = (db.prepare("SELECT COUNT(*) as c FROM refresh_tokens WHERE expires_at < datetime('now') AND revoked = 0").get() as any).c;
  checks.push({ check: 'stale_tokens', status: staleTokens < 50 ? 'ok' : 'warning', detail: `${staleTokens} refresh tokens expirés` });

  // Pending webhooks
  const failedWebhooks = (db.prepare("SELECT COUNT(*) as c FROM webhook_logs WHERE status = 'failed' AND created_at > datetime('now', '-1 hour')").get() as any).c;
  checks.push({ check: 'failed_webhooks', status: failedWebhooks < 10 ? 'ok' : 'warning', detail: `${failedWebhooks} échecs webhooks (1h)` });

  res.json({ success: true, data: checks });
}));

// POST /api/v1/admin/cleanup — cleanup stale data
router.post('/api/v1/admin/cleanup', requireAuth, requireRole('super_admin'), asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { type } = req.body; // 'sessions', 'tokens', 'logs', 'all'

  const results: Record<string, number> = {};

  if (type === 'sessions' || type === 'all') {
    const r = db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
    results.sessions = (r as any).changes;
  }
  if (type === 'tokens' || type === 'all') {
    const r = db.prepare("DELETE FROM refresh_tokens WHERE expires_at < datetime('now')").run();
    results.tokens = (r as any).changes;
  }
  if (type === 'logs' || type === 'all') {
    const r = db.prepare("DELETE FROM webhook_logs WHERE created_at < datetime('now', '-30 days')").run();
    results.webhook_logs = (r as any).changes;
    const r2 = db.prepare("DELETE FROM email_logs WHERE sent_at < datetime('now', '-90 days')").run();
    results.email_logs = (r2 as any).changes;
    const r3 = db.prepare("DELETE FROM audit_logs WHERE created_at < datetime('now', '-365 days')").run();
    results.audit_logs = (r3 as any).changes;
  }

  res.json({ success: true, data: { message: 'Nettoyage effectué', deleted: results } });
}));

export default router;
