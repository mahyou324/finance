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

describe('TAP Calculations', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should calculate TAP with no invoices', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test SARL', nif: '001' }]);
    const { calculateTAP } = await import('../tap-calculations');
    const result = calculateTAP({ year: 2025, month: 6 });
    expect(result.chiffreAffaires).toBe(0);
    expect(result.tapDue).toBe(0);
    expect(result.totalAPayer).toBe(0);
  });

  it('should calculate TAP from invoices', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test', nif: '001' }]);
    store['forsa_finance_invoices'] = JSON.stringify([
      { id: 'inv-1', totalHT: 100000, status: 'sent', date: '2025-06-15', created_at: '2025-06-15' },
      { id: 'inv-2', totalHT: 200000, status: 'paid', date: '2025-06-20', created_at: '2025-06-20' },
    ]);
    const { calculateTAP } = await import('../tap-calculations');
    const result = calculateTAP({ year: 2025, month: 6 });
    expect(result.chiffreAffaires).toBe(300000);
    expect(result.baseImposable).toBe(270000);
    expect(result.tapDue).toBe(4050);
    expect(result.totalAPayer).toBe(4050);
  });

  it('should use correct taux (1.5%)', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test', nif: '001' }]);
    const { calculateTAP } = await import('../tap-calculations');
    const result = calculateTAP({ year: 2025, month: 6 });
    expect(result.tauxTAP).toBe(0.015);
  });

  it('should include 10% abattement', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test', nif: '001' }]);
    store['forsa_finance_invoices'] = JSON.stringify([
      { id: 'inv-1', totalHT: 100000, status: 'sent', date: '2025-06-01', created_at: '2025-06-01' },
    ]);
    const { calculateTAP } = await import('../tap-calculations');
    const result = calculateTAP({ year: 2025, month: 6 });
    expect(result.abattement).toBe(10000);
    expect(result.baseImposable).toBe(90000);
  });

  it('should save TAP declaration', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test', nif: '001' }]);
    store['forsa_finance_tax_declarations'] = JSON.stringify([]);
    const { calculateTAP, saveTAPDeclaration } = await import('../tap-calculations');
    const result = calculateTAP({ year: 2025, month: 6 });
    saveTAPDeclaration(result);
    const saved = JSON.parse(store['forsa_finance_tax_declarations'] || '[]');
    expect(saved.length).toBe(1);
    expect(saved[0].type).toBe('tap');
  });
});
