import { describe, it, expect, beforeEach } from 'vitest';

// Mock localStorage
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

describe('IBS Calculations', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should calculate correctly with no data', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{
      id: 'comp-1', name: 'Test SARL', nif: '001234567890123',
      rc: '12/34-5678901', address: 'Alger', industry: 'Services',
    }]);
    store['forsa_finance_entreprise_config'] = JSON.stringify({
      infoLegale: { raisonSociale: 'Test SARL', formeJuridique: 'SARL', nif: '001234567890123' },
    });

    const { calculateIBS } = await import('../ibs-calculations');
    const result = calculateIBS({ year: 2025 });

    expect(result).toBeDefined();
    expect(result.companyInfo.name).toBe('Test SARL');
    expect(result.ibsDu).toBe(0);
    expect(result.resultatAvantImpots).toBe(0);
    expect(result.regime).toContain('26');
  });

  it('should calculate IBS with revenue', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test', nif: '001' }]);
    store['forsa_finance_invoices'] = JSON.stringify([
      { id: 'inv-1', totalHT: 1000000, status: 'sent', date: '2025-06-01', created_at: '2025-06-01' },
      { id: 'inv-2', totalHT: 500000, status: 'paid', date: '2025-06-15', created_at: '2025-06-15' },
    ]);
    store['forsa_finance_payslips'] = JSON.stringify([
      { id: 'p-1', gross_salary: 60000, created_at: '2025-06-01' },
    ]);

    const { calculateIBS } = await import('../ibs-calculations');
    const result = calculateIBS({ year: 2025 });

    expect(result.chiffreAffaires).toBe(1500000);
    expect(result.fraisPersonnel).toBe(60000);
    expect(result.ibsDu).toBeGreaterThan(0);
  });

  it('should calculate reduced rate IBS', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test', nif: '001' }]);
    const { calculateIBS } = await import('../ibs-calculations');
    const result = calculateIBS({ year: 2025, regime: 'reduit' });
    expect(result.tauxIBS).toBe(0.19);
    expect(result.regime).toContain('19');
  });

  it('should generate 3 acomptes provisionnels', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test', nif: '001' }]);
    const { calculateIBS } = await import('../ibs-calculations');
    const result = calculateIBS({ year: 2025 });
    expect(result.acomptes).toHaveLength(3);
    expect(result.acomptes[0].numero).toBe(1);
    expect(result.acomptes[1].numero).toBe(2);
    expect(result.acomptes[2].numero).toBe(3);
  });

  it('should save IBS declaration to localStorage', async () => {
    store['forsa_finance_companies'] = JSON.stringify([{ id: 'comp-1', name: 'Test', nif: '001' }]);
    store['forsa_finance_tax_declarations'] = JSON.stringify([]);
    const { calculateIBS, saveIBSDeclaration } = await import('../ibs-calculations');
    const result = calculateIBS({ year: 2025 });
    saveIBSDeclaration(result);
    const saved = JSON.parse(store['forsa_finance_tax_declarations'] || '[]');
    expect(saved.length).toBe(1);
    expect(saved[0].type).toBe('ibs');
    expect(saved[0].total_amount).toBe(result.ibsDu);
  });
});
