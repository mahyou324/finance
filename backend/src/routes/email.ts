import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { getDatabase } from '../database';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../middleware/validate';
import { sendEmail, testConnection } from '../services/email';
import { invoiceTemplate, payslipTemplate, reminderTemplate, alertTemplate, testEmailTemplate } from '../services/email-templates';

const router = Router();

// GET /api/v1/email/smtp — get SMTP config
router.get('/api/v1/email/smtp', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const get = (k: string) => {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(k) as any;
    return row?.value || '';
  };
  const config = {
    host: get('smtp_host'),
    port: parseInt(get('smtp_port'), 10) || 587,
    secure: get('smtp_secure') === 'true',
    user: get('smtp_user'),
    pass: get('smtp_pass') ? '••••••' : '',
    from_name: get('smtp_from_name'),
    from_email: get('smtp_from_email'),
  };
  res.json({ success: true, data: config });
}));

// PUT /api/v1/email/smtp — update SMTP config
router.put('/api/v1/email/smtp', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { host, port, secure, user, pass, from_name, from_email } = req.body;
  const set = (k: string, v: any) => {
    if (v === undefined) return;
    const existing = db.prepare('SELECT value FROM settings WHERE key = ?').get(k) as any;
    if (existing) {
      db.prepare('UPDATE settings SET value = ?, updated_at = datetime(\'now\') WHERE key = ?').run(String(v), k);
    } else {
      db.prepare('INSERT INTO settings (key, value, category) VALUES (?, ?, ?)').run(k, String(v), 'smtp');
    }
  };
  set('smtp_host', host);
  if (port !== undefined) set('smtp_port', port);
  if (secure !== undefined) set('smtp_secure', secure);
  set('smtp_user', user);
  if (pass && pass !== '••••••') set('smtp_pass', pass);
  set('smtp_from_name', from_name);
  set('smtp_from_email', from_email);

  res.json({ success: true, data: { message: 'Configuration SMTP sauvegardée' } });
}));

// POST /api/v1/email/test — test SMTP connection + send test email
router.post('/api/v1/email/test', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const connectResult = await testConnection();
  if (!connectResult.success) {
    return res.status(400).json({ success: false, error: connectResult.error });
  }
  const testEmail = req.body.email || req.user!.email;
  const result = await sendEmail({
    to: testEmail,
    subject: 'Test de connexion SMTP — Forsa Finance',
    html: testEmailTemplate(),
  }, req.user!.userId);

  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  res.json({ success: true, data: { message: 'Email de test envoyé', messageId: result.messageId } });
}));

// POST /api/v1/email/send — send arbitrary email
router.post('/api/v1/email/send', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const { to, subject, html, cc, bcc } = req.body;
  if (!to || !subject || !html) {
    return res.status(400).json({ success: false, error: 'Destinataire, sujet et contenu requis' });
  }
  const result = await sendEmail({ to, subject, html, cc, bcc }, req.user!.userId);
  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json({ success: true, data: { message: 'Email envoyé', messageId: result.messageId } });
}));

// POST /api/v1/email/send/invoice — send invoice email
router.post('/api/v1/email/send/invoice', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { invoiceId, to, pdfLink } = req.body;
  if (!invoiceId || !to) return res.status(400).json({ success: false, error: 'invoiceId et to requis' });

  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId) as any;
  if (!invoice) return res.status(404).json({ success: false, error: 'Facture introuvable' });

  const result = await sendEmail({
    to,
    subject: `Facture ${invoice.number} — Forsa Finance`,
    html: invoiceTemplate(invoice.number, invoice.client_name || 'Client', `${invoice.totalTTC?.toLocaleString()} DA`, invoice.due_date || '', pdfLink),
  }, req.user!.userId);

  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json({ success: true, data: { message: 'Facture envoyée', messageId: result.messageId } });
}));

// POST /api/v1/email/send/payslip — send payslip email
router.post('/api/v1/email/send/payslip', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { payslipId, to } = req.body;
  if (!payslipId || !to) return res.status(400).json({ success: false, error: 'payslipId et to requis' });

  const payslip = db.prepare('SELECT * FROM payslips WHERE id = ?').get(payslipId) as any;
  if (!payslip) return res.status(404).json({ success: false, error: 'Fiche de paie introuvable' });

  const result = await sendEmail({
    to,
    subject: `Fiche de paie ${payslip.period || ''} — Forsa Finance`,
    html: payslipTemplate(payslip.employee_name || 'Employé', payslip.period || '', `${payslip.net_salary?.toLocaleString()} DA`),
  }, req.user!.userId);

  if (!result.success) return res.status(400).json({ success: false, error: result.error });
  res.json({ success: true, data: { message: 'Fiche de paie envoyée', messageId: result.messageId } });
}));

// GET /api/v1/email/logs — email history
router.get('/api/v1/email/logs', requireAuth, asyncHandler(async (req: Request, res: Response) => {
  const db = getDatabase();
  const { limit, offset } = req.query;
  let sql = 'SELECT * FROM email_logs ORDER BY sent_at DESC';
  const params: any[] = [];
  if (limit) { sql += ' LIMIT ?'; params.push(Number(limit)); }
  if (offset) { sql += ' OFFSET ?'; params.push(Number(offset)); }
  const rows = db.prepare(sql).all(...params);
  const total = (db.prepare('SELECT COUNT(*) as c FROM email_logs').get() as any).c;
  res.json({ success: true, data: rows, total });
}));

export default router;
