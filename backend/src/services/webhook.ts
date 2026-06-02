import crypto from 'crypto';
import { getDatabase } from '../database';

interface WebhookSubscription {
  id: string;
  company_id: string;
  url: string;
  events: string;       // JSON array of event strings
  secret: string;
  active: number;
  created_at: string;
  updated_at: string;
}

const VALID_EVENTS = [
  'invoice.created', 'invoice.updated', 'invoice.deleted', 'invoice.paid',
  'employee.created', 'employee.updated', 'employee.deleted',
  'product.created', 'product.updated', 'product.deleted', 'product.low_stock',
  'client.created', 'client.updated', 'client.deleted',
  'payment.received', 'payment.sent',
  'payslip.created',
  'stock.in', 'stock.out',
  'user.login', 'user.logout',
];

function isValidEvent(event: string): boolean {
  return VALID_EVENTS.includes(event);
}

function getActiveWebhooks(companyId: string, event: string): WebhookSubscription[] {
  const db = getDatabase();
  const rows = db.prepare(
    'SELECT * FROM webhooks WHERE company_id = ? AND active = 1'
  ).all(companyId) as WebhookSubscription[];
  return rows.filter(w => {
    try {
      return JSON.parse(w.events).includes(event);
    } catch {
      return false;
    }
  });
}

async function fireWebhook(webhook: WebhookSubscription, event: string, payload: any): Promise<{ success: boolean; status?: number; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const body = JSON.stringify({
      event,
      timestamp: new Date().toISOString(),
      data: payload,
    });

    const signature = await createSignature(body, webhook.secret);

    const response = await fetch(webhook.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forsa-Event': event,
        'X-Forsa-Signature': signature,
        'User-Agent': 'ForsaFinance-Webhook/1.0',
      },
      body,
      signal: controller.signal,
    });

    clearTimeout(timeout);
    return { success: response.ok, status: response.status };
  } catch (err: any) {
    clearTimeout(timeout);
    return { success: false, error: err.message };
  }
}

async function createSignature(body: string, secret: string): Promise<string> {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

function logWebhookDelivery(webhookId: string, event: string, status: string, responseCode?: number, error?: string) {
  try {
    const db = getDatabase();
    const { v4: uuid } = require('uuid');
    db.prepare(
      `INSERT INTO webhook_logs (id, webhook_id, event, status, response_code, error, created_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`
    ).run(uuid(), webhookId, event, status, responseCode || null, error || '');
  } catch { /* silent */ }
}

async function dispatchEvent(companyId: string, event: string, payload: any): Promise<void> {
  const webhooks = getActiveWebhooks(companyId, event);
  if (webhooks.length === 0) return;

  const results = await Promise.allSettled(
    webhooks.map(w => fireWebhook(w, event, payload))
  );

  const db = getDatabase();

  webhooks.forEach((w, i) => {
    const r = results[i];
    if (r.status === 'fulfilled') {
      logWebhookDelivery(w.id, event, r.value.success ? 'success' : 'failed', r.value.status, r.value.error);
    } else {
      logWebhookDelivery(w.id, event, 'failed', undefined, r.reason?.message || 'Unknown error');
    }
  });

  // Clean old logs (>30 days)
  db.prepare("DELETE FROM webhook_logs WHERE created_at < datetime('now', '-30 days')").run();
}

export { dispatchEvent, getActiveWebhooks, fireWebhook, isValidEvent, VALID_EVENTS };
export type { WebhookSubscription };
