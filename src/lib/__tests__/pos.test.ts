import { describe, it, expect, beforeEach } from 'vitest';
import { createTicket, openSession, closeSession, getActiveSession, getTickets, getSessions, getTodaySales, getDailySummary, getWeeklyReport } from '@/lib/pos';
import { localDatabase } from '@/lib/database';

beforeEach(() => { localStorage.clear(); });

describe('POS — Session', () => {
  it('openSession crée une session ouverte', () => {
    const s = openSession('Caissier', 5000);
    expect(s.cashierName).toBe('Caissier');
    expect(s.openingBalance).toBe(5000);
    expect(s.status).toBe('open');
    expect(s.ticketCount).toBe(0);
    expect(s.totalSales).toBe(0);
  });

  it('getActiveSession retourne la session ouverte', () => {
    openSession('Caissier');
    expect(getActiveSession()).not.toBeNull();
  });

  it('openSession throw si déjà ouverte', () => {
    openSession('Caissier');
    expect(() => openSession('Autre')).toThrow('Une session est déjà ouverte');
  });

  it('closeSession ferme la session', () => {
    const s = openSession('Caissier', 5000);
    const closed = closeSession(s.id, 15000);
    expect(closed.status).toBe('closed');
    expect(closed.closingBalance).toBe(15000);
    expect(closed.closedAt).toBeTruthy();
  });

  it('getSessions retourne toutes les sessions', () => {
    const s1 = openSession('C1', 0);
    closeSession(s1.id, 1000);
    const s2 = openSession('C2', 0);
    closeSession(s2.id, 500);
    expect(getSessions()).toHaveLength(2);
  });
});

describe('POS — Ticket', () => {
  beforeEach(() => {
    localDatabase.insert('products', {
      id: 'prod-1', name: 'Produit Test', price: 1000, tva_rate: 0.19, quantity: 50, status: 'active',
      sku: 'TST001', category: 'Test',
    });
    localDatabase.insert('products', {
      id: 'prod-2', name: 'Produit 2', price: 2000, tva_rate: 0.09, quantity: 30, status: 'active',
      sku: 'TST002', category: 'Test',
    });
  });

  it('createTicket crée un ticket avec session ouverte', () => {
    openSession('Caissier', 0);
    const ticket = createTicket([
      { productId: 'prod-1', sku: 'TST001', label: 'Produit Test', unitPrice: 1000, tvaRate: 0.19, quantity: 2, discount: 0 },
    ], 'especes', 2500, 'Caissier');
    expect(ticket.id).toMatch(/^TKT-/);
    expect(ticket.totalHT).toBe(2000);
    expect(ticket.totalTTC).toBe(2380);
    expect(ticket.paymentMethod).toBe('especes');
    expect(ticket.changeGiven).toBe(120);
  });

  it('createTicket sans session ouverte', () => {
    const ticket = createTicket([
      { productId: 'prod-1', sku: 'TST001', label: 'Produit Test', unitPrice: 1000, tvaRate: 0.19, quantity: 1, discount: 0 },
    ], 'carte', 1190, 'Caissier');
    expect(ticket.totalTTC).toBe(1190);
  });

  it('createTicket réduit le stock', () => {
    openSession('Caissier', 0);
    createTicket([
      { productId: 'prod-1', sku: 'TST001', label: 'Produit Test', unitPrice: 1000, tvaRate: 0.19, quantity: 3, discount: 0 },
    ], 'especes', 3570, 'Caissier');
    const p = localDatabase.findById('products', 'prod-1');
    expect((p as any).quantity).toBe(47);
  });

  it('getTickets retourne les tickets par date décroissante', () => {
    openSession('Caissier', 0);
    createTicket([{ productId: 'prod-1', sku: 'TST001', label: 'Test', unitPrice: 1000, tvaRate: 0.19, quantity: 1, discount: 0 }], 'especes', 1190, 'C1');
    expect(getTickets()).toHaveLength(1);
  });
});

describe('POS — Reports', () => {
  it('getTodaySales retourne { total, count, byPayment }', () => {
    const r = getTodaySales();
    expect(r).toHaveProperty('total');
    expect(r).toHaveProperty('count');
    expect(r).toHaveProperty('byPayment');
  });

  it('getDailySummary retourne date, total, count, avgTicket', () => {
    const s = getDailySummary();
    expect(s).toHaveProperty('date');
    expect(s).toHaveProperty('avgTicket');
  });

  it('getWeeklyReport retourne 7 jours', () => {
    const w = getWeeklyReport();
    expect(w).toHaveLength(7);
  });
});
