import nodemailer from 'nodemailer';
import { getDatabase } from '../database';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  cc?: string[];
  bcc?: string[];
  attachments?: Array<{ filename: string; content: Buffer | string; contentType?: string }>;
  replyTo?: string;
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
}

const KEY = (k: string) => `smtp_${k}`;

function getSmtpConfig(): SmtpConfig | null {
  const db = getDatabase();
  const get = (key: string) => {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as any;
    return row?.value || '';
  };

  const config: SmtpConfig = {
    host: get(KEY('host')),
    port: parseInt(get(KEY('port')), 10) || 587,
    secure: get(KEY('secure')) === 'true',
    user: get(KEY('user')),
    pass: get(KEY('pass')),
    fromName: get(KEY('from_name')) || 'Forsa Finance',
    fromEmail: get(KEY('from_email')),
  };

  if (!config.host || !config.user || !config.pass || !config.fromEmail) return null;
  return config;
}

function createTransport(config: SmtpConfig) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
    pool: true,
    maxConnections: 3,
    rateDelta: 1000,
    rateLimit: 5,
  });
}

function logEmail(userId: string | undefined, to: string, subject: string, status: string, error?: string) {
  try {
    const db = getDatabase();
    const { v4: uuid } = require('uuid');
    db.prepare(`INSERT INTO email_logs (id, user_id, recipient, subject, status, error, sent_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`)
      .run(uuid(), userId || '', to, subject, status, error || '');
  } catch { /* silent */ }
}

async function sendEmail(options: EmailOptions, userId?: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const config = getSmtpConfig();
  if (!config) {
    logEmail(userId, options.to, options.subject, 'failed', 'SMTP non configuré');
    return { success: false, error: 'SMTP non configuré. Configurez les paramètres SMTP dans Paramètres > Email.' };
  }

  try {
    const transporter = createTransport(config);
    const info = await transporter.sendMail({
      from: `"${config.fromName}" <${config.fromEmail}>`,
      to: options.to,
      cc: options.cc?.join(', '),
      bcc: options.bcc?.join(', '),
      subject: options.subject,
      html: options.html,
      attachments: options.attachments,
      replyTo: options.replyTo,
    });

    logEmail(userId, options.to, options.subject, 'sent', info.messageId);
    transporter.close();
    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    logEmail(userId, options.to, options.subject, 'failed', err.message);
    return { success: false, error: err.message };
  }
}

async function testConnection(): Promise<{ success: boolean; error?: string }> {
  const config = getSmtpConfig();
  if (!config) return { success: false, error: 'SMTP non configuré' };
  try {
    const transporter = createTransport(config);
    await transporter.verify();
    transporter.close();
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export { sendEmail, testConnection, getSmtpConfig };
export type { EmailOptions, SmtpConfig };
