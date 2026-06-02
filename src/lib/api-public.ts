// API REST Publique — Webhooks, API tokens, endpoints externes
import { logger } from './logger';
import { logAudit } from './audit-trail';
import { localDatabase } from './database';

export interface APIToken {
  id: string;
  name: string;
  token: string;
  permissions: string[];
  lastUsed?: string;
  createdAt: string;
  expiresAt?: string;
  isActive: boolean;
}

export interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  events: string[];
  secret: string;
  lastTriggered?: string;
  createdAt: string;
  isActive: boolean;
}

const TOKENS_KEY = 'forsa_api_tokens';
const WEBHOOKS_KEY = 'forsa_api_webhooks';

function genId(): string { return `api-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function genToken(): string { return `ft_${Array.from({ length: 48 }, () => Math.random().toString(36)[2]).join('')}`; }
function genSecret(): string { return `whsec_${Array.from({ length: 32 }, () => Math.random().toString(36)[2]).join('')}`; }

export function createAPIToken(params: { name: string; permissions: string[]; expiresInDays?: number }): APIToken {
  const token: APIToken = {
    id: genId(), name: params.name, token: genToken(),
    permissions: params.permissions, createdAt: new Date().toISOString(),
    isActive: true,
    expiresAt: params.expiresInDays ? new Date(Date.now() + params.expiresInDays * 86400000).toISOString() : undefined,
  };
  const tokens = getAllTokens();
  tokens.push(token);
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
  logAudit('create', 'api_tokens', token.id, {});
  return token;
}

export function getAllTokens(): APIToken[] {
  try { return JSON.parse(localStorage.getItem(TOKENS_KEY) || '[]'); } catch { return []; }
}

export function revokeToken(id: string): boolean {
  const tokens = getAllTokens();
  const idx = tokens.findIndex(t => t.id === id);
  if (idx === -1) return false;
  tokens[idx].isActive = false;
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
  return true;
}

export function validateToken(token: string): APIToken | null {
  const tokens = getAllTokens();
  const t = tokens.find(t => t.token === token && t.isActive);
  if (!t) return null;
  if (t.expiresAt && new Date(t.expiresAt) < new Date()) return null;
  t.lastUsed = new Date().toISOString();
  const idx = tokens.findIndex(x => x.id === t.id);
  if (idx >= 0) { tokens[idx] = t; localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens)); }
  return t;
}

// Webhooks
export function createWebhook(params: { name: string; url: string; events: string[] }): WebhookConfig {
  const wh: WebhookConfig = {
    id: genId(), name: params.name, url: params.url, events: params.events,
    secret: genSecret(), createdAt: new Date().toISOString(), isActive: true,
  };
  const webhooks = getAllWebhooks();
  webhooks.push(wh);
  localStorage.setItem(WEBHOOKS_KEY, JSON.stringify(webhooks));
  logAudit('create', 'api_webhooks', wh.id, {});
  return wh;
}

export function getAllWebhooks(): WebhookConfig[] {
  try { return JSON.parse(localStorage.getItem(WEBHOOKS_KEY) || '[]'); } catch { return []; }
}

export function deleteWebhook(id: string): boolean {
  const webhooks = getAllWebhooks().filter(w => w.id !== id);
  if (webhooks.length === getAllWebhooks().length) return false;
  localStorage.setItem(WEBHOOKS_KEY, JSON.stringify(webhooks));
  return true;
}

export function triggerWebhook(event: string, payload: any): void {
  const webhooks = getAllWebhooks().filter(w => w.isActive && w.events.includes(event));
  for (const wh of webhooks) {
    fetch(wh.url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Webhook-Secret': wh.secret },
      body: JSON.stringify({ event, payload, timestamp: new Date().toISOString() }),
    }).then(() => {
      wh.lastTriggered = new Date().toISOString();
      const all = getAllWebhooks();
      const idx = all.findIndex(w => w.id === wh.id);
      if (idx >= 0) { all[idx] = wh; localStorage.setItem(WEBHOOKS_KEY, JSON.stringify(all)); }
      logger.info(`[WEBHOOK] ${event} → ${wh.name}`);
    }).catch(e => logger.error(`[WEBHOOK] Échec ${wh.name}`, { error: String(e) }));
  }
}

export const API_EVENTS = [
  'invoice.created', 'invoice.paid', 'invoice.overdue',
  'employee.created', 'employee.updated',
  'stock.low', 'stock.movement',
  'payroll.processed',
  'client.created', 'supplier.created',
  'payment.received',
] as const;

// Endpoints simulés pour l'API publique
export function handleAPIRequest(method: string, path: string, body?: any, token?: string): { status: number; data?: any; error?: string } {
  const t = token ? validateToken(token) : null;
  if (token && !t) return { status: 401, error: 'Token invalide ou expiré' };
  if (path === '/health') return { status: 200, data: { status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' } };
  if (path === '/stats' && t?.permissions.includes('read')) {
    const employees = (localDatabase.getTable('employees') as any[]).length;
    const invoices = (localDatabase.getTable('invoices') as any[]).length;
    const products = (localDatabase.getTable('products') as any[]).length;
    return { status: 200, data: { employees, invoices, products, uptime: process.uptime ? Math.floor(process.uptime()) : 0 } };
  }
  if (path.startsWith('/data/') && t?.permissions.includes('read')) {
    const table = path.split('/')[2];
    if (!['employees','invoices','products','clients','suppliers'].includes(table)) return { status: 404, error: 'Table inconnue' };
    const data = localDatabase.getTable(table);
    return { status: 200, data };
  }
  if (path === '/fraud/scan' && t?.permissions.includes('admin')) {
    const { runFraudDetection } = require('./anti-fraud');
    const alerts = runFraudDetection();
    return { status: 200, data: { alerts, count: alerts.length } };
  }
  return { status: 404, error: 'Route inconnue' };
}
