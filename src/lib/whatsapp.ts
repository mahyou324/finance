import { logger } from './logger';
import { localDatabase } from './database';
import type { DatabaseRecord } from './database';

export interface WhatsAppConfig {
  enabled: boolean;
  phoneNumber: string;
  businessId?: string;
  apiKey?: string;
  templateNamespace?: string;
}

export interface WhatsAppMessage {
  to: string;
  templateName: string;
  parameters: Record<string, string>;
}

export interface WhatsAppNotification {
  id: string;
  recipient: string;
  message: string;
  status: 'pending' | 'sent' | 'failed';
  createdAt: string;
  sentAt?: string;
  error?: string;
}

const CONFIG_KEY = 'forsa_finance_whatsapp_config';

export function getWhatsAppConfig(): WhatsAppConfig {
  if (typeof window === 'undefined') return { enabled: false, phoneNumber: '' };
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    return raw ? JSON.parse(raw) : { enabled: false, phoneNumber: '' };
  } catch {
    return { enabled: false, phoneNumber: '' };
  }
}

export function saveWhatsAppConfig(config: WhatsAppConfig): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  logger.info('[WhatsApp] Configuration sauvegardée');
}

export async function sendWhatsAppViaBackend(message: WhatsAppMessage): Promise<boolean> {
  try {
    const config = getWhatsAppConfig();
    if (!config.enabled) {
      logger.warn('[WhatsApp] Module désactivé');
      return false;
    }
    const res = await fetch('/api/v1/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: message.to,
        templateName: message.templateName,
        parameters: message.parameters,
        businessId: config.businessId,
      }),
    });
    if (!res.ok) throw new Error(`WhatsApp API returned ${res.status}`);
    return true;
  } catch (error: any) {
    logger.error('[WhatsApp] Échec envoi backend', { error: error.message });
    return false;
  }
}

export function queueMessage(recipient: string, message: string): void {
  try {
    const notifications = getNotificationQueue();
    const entry: WhatsAppNotification = {
      id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      recipient,
      message,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    notifications.push(entry);
    localStorage.setItem('forsa_finance_whatsapp_queue', JSON.stringify(notifications));
    logger.info('[WhatsApp] Message mis en file d\'attente', { recipient });
  } catch (error) {
    logger.error('[WhatsApp] Échec file d\'attente', { error });
  }
}

export function getNotificationQueue(): WhatsAppNotification[] {
  try {
    const raw = localStorage.getItem('forsa_finance_whatsapp_queue');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function processQueue(): void {
  const notifications = getNotificationQueue();
  const pending = notifications.filter(n => n.status === 'pending');
  for (const notification of pending) {
    try {
      const message: WhatsAppMessage = {
        to: notification.recipient,
        templateName: 'notification',
        parameters: { message: notification.message },
      };
      sendWhatsAppViaBackend(message).then(sent => {
        notification.status = sent ? 'sent' : 'failed';
        notification.sentAt = sent ? new Date().toISOString() : undefined;
        notification.error = sent ? undefined : 'Échec envoi';
        localStorage.setItem('forsa_finance_whatsapp_queue', JSON.stringify(notifications));
      });
    } catch (error: any) {
      notification.status = 'failed';
      notification.error = error.message;
      localStorage.setItem('forsa_finance_whatsapp_queue', JSON.stringify(notifications));
    }
  }
}

export function clearNotificationQueue(): void {
  localStorage.removeItem('forsa_finance_whatsapp_queue');
}

export function sendInvoiceNotification(invoice: DatabaseRecord): void {
  try {
    const clients = localDatabase.findAll('clients');
    const client = clients.find(c => c.id === invoice.client_id);
    const phone = client?.phone || client?.mobile;
    if (!phone) {
      logger.warn('[WhatsApp] Client sans numéro', { clientId: invoice.client_id });
      return;
    }
    const total = invoice.totalTTC || invoice.total || 0;
    const message = `Nouvelle facture ${invoice.invoice_number || invoice.reference || ''} de ${Number(total).toLocaleString()} DZD`;
    queueMessage(phone, message);
    logger.info('[WhatsApp] Notification facture envoyée', { phone, total });
  } catch (error) {
    logger.error('[WhatsApp] Échec notification facture', { error });
  }
}

export function sendPaymentReminder(invoice: DatabaseRecord): void {
  try {
    const clients = localDatabase.findAll('clients');
    const client = clients.find(c => c.id === invoice.client_id);
    const phone = client?.phone || client?.mobile;
    if (!phone) return;
    const total = invoice.totalTTC || invoice.total || 0;
    const message = `Rappel: Facture ${invoice.invoice_number || ''} de ${Number(total).toLocaleString()} DZD arrive à échéance`;
    queueMessage(phone, message);
  } catch (error) {
    logger.error('[WhatsApp] Échec rappel paiement', { error });
  }
}
