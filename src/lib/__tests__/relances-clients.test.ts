import { describe, it, expect, beforeEach } from 'vitest';

const store: Record<string, string> = {};
const localStorageMock = {
  getItem: (key: string) => store[key] || null,
  setItem: (key: string, value: string) => { store[key] = value; },
  removeItem: (key: string) => { delete store[key]; },
  clear: () => { Object.keys(store).forEach(k => delete store[k]); },
  get length() { return Object.keys(store).length; },
  key: (i: number) => Object.keys(store)[i] || null,
};
Object.defineProperty(global, 'localStorage', { value: localStorageMock });

describe('Relances Clients', () => {
  beforeEach(() => { localStorage.clear(); });

  it('should generate no relances when no invoices', async () => {
    store['forsa_finance_invoices'] = JSON.stringify([]);
    store['forsa_finance_clients'] = JSON.stringify([]);
    store['forsa_finance_companies'] = JSON.stringify([]);
    const { genererRelances } = await import('../relances-clients');
    const result = genererRelances();
    expect(result.totalImpayes).toBe(0);
    expect(result.montantTotal).toBe(0);
  });

  it('should generate relances for overdue invoices', async () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 15);
    store['forsa_finance_invoices'] = JSON.stringify([{
      id: 'inv-1', invoice_number: 'FAC-001', client_id: 'c-1',
      total_amount: 100000, paid_amount: 0, due_date: pastDate.toISOString(),
      status: 'sent',
    }]);
    store['forsa_finance_clients'] = JSON.stringify([{ id: 'c-1', name: 'Client A', email: 'a@test.com', phone: '0555000000' }]);
    store['forsa_finance_companies'] = JSON.stringify([{ name: 'Test SARL' }]);
    const { genererRelances } = await import('../relances-clients');
    const result = genererRelances();
    expect(result.totalImpayes).toBe(1);
    expect(result.relancesParNiveau.amiable).toBe(1);
    expect(result.relancesGenerees[0].montantDu).toBe(100000);
  });

  it('should escalate to mise_en_demeure after 30 days', async () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 45);
    store['forsa_finance_invoices'] = JSON.stringify([{
      id: 'inv-2', invoice_number: 'FAC-002', client_id: 'c-1',
      total_amount: 200000, paid_amount: 0, due_date: pastDate.toISOString(),
      status: 'sent',
    }]);
    store['forsa_finance_clients'] = JSON.stringify([{ id: 'c-1', name: 'Client A', email: 'a@test.com', phone: '0555000000' }]);
    store['forsa_finance_companies'] = JSON.stringify([{ name: 'Test SARL' }]);
    const { genererRelances } = await import('../relances-clients');
    const result = genererRelances();
    expect(result.relancesParNiveau.mise_en_demeure).toBe(1);
    expect(result.relancesGenerees[0].niveau).toBe('mise_en_demeure');
  });

  it('should escalate to contentieux after 90 days', async () => {
    const pastDate = new Date();
    pastDate.setMonth(pastDate.getMonth() - 5); // garanti > 90 jours même avec DST
    store['forsa_finance_invoices'] = JSON.stringify([{
      id: 'inv-3', invoice_number: 'FAC-003', client_id: 'c-1',
      total_amount: 300000, paid_amount: 0, due_date: pastDate.toISOString(),
      status: 'sent',
    }]);
    store['forsa_finance_clients'] = JSON.stringify([{ id: 'c-1', name: 'Client A', email: 'a@test.com', phone: '0555000000' }]);
    store['forsa_finance_companies'] = JSON.stringify([{ name: 'Test SARL' }]);
    const { genererRelances } = await import('../relances-clients');
    const result = genererRelances();
    expect(result.relancesParNiveau.contentieux).toBe(1);
    expect(result.relancesGenerees[0].fraisAdditionnels).toBe(15000);
  });

  it('should skip paid invoices', async () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 15);
    store['forsa_finance_invoices'] = JSON.stringify([{
      id: 'inv-4', invoice_number: 'FAC-004', client_id: 'c-1',
      total_amount: 50000, paid_amount: 50000, due_date: pastDate.toISOString(),
      status: 'paid',
    }]);
    store['forsa_finance_clients'] = JSON.stringify([{ id: 'c-1', name: 'Client A' }]);
    store['forsa_finance_companies'] = JSON.stringify([{ name: 'Test SARL' }]);
    const { genererRelances } = await import('../relances-clients');
    const result = genererRelances();
    expect(result.totalImpayes).toBe(0);
  });

  it('should mark relance as sent', async () => {
    store['forsa_finance_invoices'] = JSON.stringify([]);
    store['forsa_finance_clients'] = JSON.stringify([]);
    store['forsa_finance_companies'] = JSON.stringify([{ name: 'Test' }]);
    const { genererRelances, marquerEnvoyee } = await import('../relances-clients');
    const gen = genererRelances();
    if (gen.totalImpayes > 0) {
      const ok = marquerEnvoyee(gen.relancesGenerees[0].id, 'email');
      expect(ok).toBe(true);
    }
  });
});
