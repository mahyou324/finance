import { localDatabase } from './database';
import { TAX_CONFIG } from './config';

export interface POSProduct {
  id: string;
  sku: string;
  name: string;
  price: number;
  tvaRate: number;
  stock: number;
  category: string;
  barcode?: string;
  active: boolean;
}

export interface POSCartItem {
  productId: string;
  sku: string;
  label: string;
  unitPrice: number;
  tvaRate: number;
  quantity: number;
  discount: number;
}

export interface POSTicket {
  id: string;
  date: string;
  items: POSCartItem[];
  totalHT: number;
  totalTVA: number;
  totalTTC: number;
  paymentMethod: 'especes' | 'carte' | 'cheque' | 'virement';
  amountPaid: number;
  changeGiven: number;
  cashierName: string;
  notes?: string;
}

export interface POSSession {
  id: string;
  date: string;
  cashierName: string;
  openingBalance: number;
  closingBalance: number | null;
  expectedBalance: number | null;
  status: 'open' | 'closed';
  totalSales: number;
  ticketCount: number;
  openedAt: string;
  closedAt: string | null;
}

const TICKET_KEY = 'forsa_pos_tickets';
const SESSION_KEY = 'forsa_pos_sessions';

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function getPOSProducts(): POSProduct[] {
  return (localDatabase.getTable('products') as any[]).filter(p => p.status !== 'inactive').map(p => ({
    id: p.id, sku: p.sku || p.id.slice(-6), name: p.name || p.designation || '',
    price: Number(p.price) || 0, tvaRate: Number(p.tva_rate) || TAX_CONFIG.tva.standard,
    stock: Number(p.quantity) || 0, category: p.category || 'Général', barcode: p.barcode, active: p.status !== 'inactive',
  }));
}

export function getTickets(): POSTicket[] {
  try { const r = localStorage.getItem(TICKET_KEY); return r ? JSON.parse(r) : []; } catch { return []; }
}

function saveTickets(tickets: POSTicket[]): void {
  localStorage.setItem(TICKET_KEY, JSON.stringify(tickets));
}

export function getSessions(): POSSession[] {
  try { const r = localStorage.getItem(SESSION_KEY); return r ? JSON.parse(r) : []; } catch { return []; }
}

function saveSessions(sessions: POSSession[]): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessions));
}

export function getActiveSession(): POSSession | null {
  return getSessions().find(s => s.status === 'open') || null;
}

export function openSession(cashierName: string, openingBalance: number = 0): POSSession {
  const existing = getActiveSession();
  if (existing) throw new Error('Une session est déjà ouverte');
  const sessions = getSessions();
  const session: POSSession = {
    id: generateId(), date: new Date().toISOString().split('T')[0], cashierName, openingBalance,
    closingBalance: null, expectedBalance: null, status: 'open', totalSales: 0, ticketCount: 0,
    openedAt: new Date().toISOString(), closedAt: null,
  };
  sessions.push(session);
  saveSessions(sessions);
  return session;
}

export function closeSession(sessionId: string, closingBalance: number): POSSession {
  const sessions = getSessions();
  const idx = sessions.findIndex(s => s.id === sessionId);
  if (idx === -1) throw new Error('Session introuvable');
  sessions[idx].status = 'closed';
  sessions[idx].closingBalance = closingBalance;
  sessions[idx].expectedBalance = sessions[idx].openingBalance + sessions[idx].totalSales;
  sessions[idx].closedAt = new Date().toISOString();
  saveSessions(sessions);
  return sessions[idx];
}

export function createTicket(
  items: POSCartItem[],
  paymentMethod: POSTicket['paymentMethod'],
  amountPaid: number,
  cashierName: string,
  notes?: string,
): POSTicket {
  const totalHT = items.reduce((s, i) => s + (i.unitPrice - i.discount) * i.quantity, 0);
  const totalTVA = items.reduce((s, i) => s + (i.unitPrice - i.discount) * i.quantity * i.tvaRate, 0);
  const totalTTC = totalHT + totalTVA;
  const ticket: POSTicket = {
    id: `TKT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`,
    date: new Date().toISOString(), items, totalHT, totalTVA, totalTTC,
    paymentMethod, amountPaid, changeGiven: Math.max(0, amountPaid - totalTTC), cashierName, notes,
  };

  const tickets = getTickets();
  tickets.unshift(ticket);
  saveTickets(tickets);

  for (const item of items) {
    const product = localDatabase.findById('products', item.productId);
    if (product) {
      const newQty = Math.max(0, (Number(product.quantity) || 0) - item.quantity);
      localDatabase.update('products', item.productId, { quantity: newQty });
    }
  }

  const sessions = getSessions();
  const sIdx = sessions.findIndex(s => s.status === 'open');
  if (sIdx !== -1) {
    sessions[sIdx].totalSales += totalTTC;
    sessions[sIdx].ticketCount += 1;
    saveSessions(sessions);
  }

  window.dispatchEvent(new CustomEvent('forsa-db-changed', { detail: { event: 'insert', table: 'pos_tickets' } }));
  return ticket;
}

export function getTodaySales(): { total: number; count: number; byPayment: Record<string, number> } {
  const today = new Date().toISOString().split('T')[0];
  const tickets = getTickets().filter(t => t.date.startsWith(today));
  const byPayment: Record<string, number> = {};
  for (const t of tickets) {
    byPayment[t.paymentMethod] = (byPayment[t.paymentMethod] || 0) + t.totalTTC;
  }
  return { total: tickets.reduce((s, t) => s + t.totalTTC, 0), count: tickets.length, byPayment };
}

export function getDailySummary(date?: string): { date: string; total: number; count: number; avgTicket: number } {
  const d = date || new Date().toISOString().split('T')[0];
  const tickets = getTickets().filter(t => t.date.startsWith(d));
  const total = tickets.reduce((s, t) => s + t.totalTTC, 0);
  return { date: d, total, count: tickets.length, avgTicket: tickets.length > 0 ? total / tickets.length : 0 };
}

export function getWeeklyReport(): { day: string; total: number; count: number }[] {
  const days: { day: string; total: number; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const label = d.toLocaleDateString('fr-FR', { weekday: 'short' });
    const summary = getDailySummary(d.toISOString().split('T')[0]);
    days.push({ day: label, total: summary.total, count: summary.count });
  }
  return days;
}
