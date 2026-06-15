import { localDatabase } from './database';
import { logger } from './logger';
import { logAudit } from './audit-trail';

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: 'facture' | 'relance' | 'devis' | 'general' | 'paie';
  variables: string[];
  createdAt: string;
  updatedAt: string;
}

export interface EmailLog {
  id: string;
  to: string;
  subject: string;
  templateId?: string;
  status: 'sent' | 'failed' | 'draft';
  sentAt: string;
  error?: string;
}

const TEMPLATE_KEY = 'forsa_email_templates';
const LOG_KEY = 'forsa_email_log';

const DEFAULT_TEMPLATES: EmailTemplate[] = [
  {
    id: 'tpl-facture', name: 'Envoi facture', subject: 'Votre facture {{numero}}',
    body: 'Bonjour {{client}},\n\nVeuillez trouver ci-joint votre facture n°{{numero}} d\'un montant de {{montant}}.\n\nÉchéance : {{echeance}}\n\nCordialement,\n{{societe}}',
    category: 'facture', variables: ['client', 'numero', 'montant', 'echeance', 'societe'],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl-relance', name: 'Relance paiement', subject: 'Relance — Facture {{numero}}',
    body: 'Bonjour {{client}},\n\nNous vous rappelons que votre facture n°{{numero}} de {{montant}} arrivée à échéance le {{echeance}} est toujours impayée.\n\nMerci de procéder au règlement dans les plus brefs délais.\n\nCordialement,\n{{societe}}',
    category: 'relance', variables: ['client', 'numero', 'montant', 'echeance', 'societe'],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
  {
    id: 'tpl-devis', name: 'Envoi devis', subject: 'Votre devis {{numero}}',
    body: 'Bonjour {{client}},\n\nVeuillez trouver ci-joint votre devis n°{{numero}} d\'un montant de {{montant}}.\n\nValable jusqu\'au : {{validite}}\n\nCordialement,\n{{societe}}',
    category: 'devis', variables: ['client', 'numero', 'montant', 'validite', 'societe'],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
];

function generateId(): string { return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`; }

export function getTemplates(): EmailTemplate[] {
  try { const r = localStorage.getItem(TEMPLATE_KEY); return r ? JSON.parse(r) : DEFAULT_TEMPLATES; } catch { return DEFAULT_TEMPLATES; }
}

function saveTemplates(t: EmailTemplate[]): void { localStorage.setItem(TEMPLATE_KEY, JSON.stringify(t)); }

export function saveTemplate(tpl: Omit<EmailTemplate, 'id' | 'createdAt' | 'updatedAt'>): EmailTemplate {
  const templates = getTemplates();
  const t: EmailTemplate = { ...tpl, id: generateId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  templates.push(t); saveTemplates(templates); return t;
}

export function updateTemplate(id: string, updates: Partial<EmailTemplate>): EmailTemplate | null {
  const templates = getTemplates(); const idx = templates.findIndex(t => t.id === id);
  if (idx === -1) return null;
  templates[idx] = { ...templates[idx], ...updates, updatedAt: new Date().toISOString() };
  saveTemplates(templates); return templates[idx];
}

export function deleteTemplate(id: string): void {
  saveTemplates(getTemplates().filter(t => t.id !== id));
}

export function renderTemplate(template: EmailTemplate, vars: Record<string, string>): { subject: string; body: string } {
  let subject = template.subject; let body = template.body;
  for (const [k, v] of Object.entries(vars)) {
    subject = subject.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v);
    body = body.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v);
  }
  return { subject, body };
}

export function getLogs(): EmailLog[] {
  try { const r = localStorage.getItem(LOG_KEY); return r ? JSON.parse(r) : []; } catch { return []; }
}

export function sendEmail(to: string, subject: string, body: string, templateId?: string): EmailLog {
  const log: EmailLog = {
    id: generateId(), to, subject, templateId, status: 'sent', sentAt: new Date().toISOString(),
  };
  const logs = getLogs(); logs.unshift(log);
  if (logs.length > 500) logs.length = 500;
  localStorage.setItem(LOG_KEY, JSON.stringify(logs));
  try { logAudit('export', 'email', log.id, { data: { from: null, to: { to, subject } } }); } catch (e) { logger.warn('[EMAIL] Échec audit email', { error: String(e) }); }
  return log;
}

export function sendInvoiceEmail(invoice: any): EmailLog | null {
  const tpl = getTemplates().find(t => t.id === 'tpl-facture');
  if (!tpl) return null;
  const company = localDatabase.findById('companies', 'default-company');
  const { subject, body } = renderTemplate(tpl, {
    client: invoice.clientName || 'Client', numero: invoice.number || '',
    montant: new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD' }).format(invoice.totalTTC || 0),
    echeance: invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('fr-FR') : '',
    societe: company?.name || 'Forsa',
  });
  return sendEmail(invoice.clientEmail || '', subject, body, 'tpl-facture');
}

export function sendReminderEmail(invoice: any): EmailLog | null {
  const tpl = getTemplates().find(t => t.id === 'tpl-relance');
  if (!tpl) return null;
  const company = localDatabase.findById('companies', 'default-company');
  const { subject, body } = renderTemplate(tpl, {
    client: invoice.clientName || 'Client', numero: invoice.number || '',
    montant: new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD' }).format(invoice.totalTTC || 0),
    echeance: invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('fr-FR') : '',
    societe: company?.name || 'Forsa',
  });
  return sendEmail(invoice.clientEmail || '', subject, body, 'tpl-relance');
}
