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

describe('Lettrage Comptable', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should return empty result for non-existent account', async () => {
    store['forsa_finance_journal_entries'] = JSON.stringify([]);
    store['forsa_finance_accounts'] = JSON.stringify([]);
    store['forsa_finance_invoices'] = JSON.stringify([]);
    store['forsa_finance_clients'] = JSON.stringify([]);
    store['forsa_finance_suppliers'] = JSON.stringify([]);
    const { getSoldesCompte } = await import('../lettrage-comptable');
    const result = getSoldesCompte('411');
    expect(result.encours).toEqual([]);
    expect(result.solde).toBe(0);
    expect(result.compteCode).toBe('411');
  });

  it('should detect journal entries for a given account', async () => {
    store['forsa_finance_journal_entries'] = JSON.stringify([{
      id: 'je-1', entry_number: 'JE-2025-0001', date: '2025-06-01', reference: 'FAC-001',
      lines: [{ id: 'line-1', account_code: '411', debit: 100000, credit: 0, line_number: 1 }],
    }]);
    store['forsa_finance_accounts'] = JSON.stringify([{ code: '411', name: 'Clients' }]);
    store['forsa_finance_invoices'] = JSON.stringify([]);
    store['forsa_finance_clients'] = JSON.stringify([]);
    store['forsa_finance_suppliers'] = JSON.stringify([]);
    const { getSoldesCompte } = await import('../lettrage-comptable');
    const result = getSoldesCompte('411');
    expect(result.encours).toHaveLength(1);
    expect(result.totalDebit).toBe(100000);
    expect(result.solde).toBe(100000);
  });

  it('should create and cancel lettrage', async () => {
    store['forsa_finance_journal_entries'] = JSON.stringify([{
      id: 'je-1', entry_number: 'JE-001', date: '2025-01-01',
      lines: [
        { id: 'line-1', account_code: '411', debit: 50000, credit: 0, line_number: 1 },
        { id: 'line-2', account_code: '411', debit: 0, credit: 50000, line_number: 2 },
      ],
    }]);
    store['forsa_finance_accounts'] = JSON.stringify([{ code: '411', name: 'Clients' }]);
    store['forsa_finance_invoices'] = JSON.stringify([]);
    store['forsa_finance_clients'] = JSON.stringify([]);
    store['forsa_finance_suppliers'] = JSON.stringify([]);

    const { effectuerLettrage, annulerLettrage } = await import('../lettrage-comptable');
    const ok = effectuerLettrage({
      ecrituresIds: ['line-1', 'line-2'],
      montant: 50000,
      type: 'client',
      reference: '411',
      userId: 'user-1',
      userName: 'Test',
    });
    expect(ok).toBe(true);

    const raw = store['forsa_finance_lettrages'];
    expect(raw).toBeDefined();
    const lettrages = JSON.parse(raw);
    expect(lettrages).toHaveLength(1);

    const cancelOk = annulerLettrage(lettrages[0].id);
    expect(cancelOk).toBe(true);
    expect(JSON.parse(store['forsa_finance_lettrages'])).toHaveLength(0);
  });

  it('should calculate échéancier', async () => {
    store['forsa_finance_invoices'] = JSON.stringify([
      { id: 'inv-1', invoice_number: 'FAC-001', client_id: 'c-1', total_amount: 100000, paid_amount: 0, due_date: '2024-01-01', status: 'sent' },
      { id: 'inv-2', invoice_number: 'FAC-002', client_id: 'c-1', total_amount: 200000, paid_amount: 0, due_date: '2026-12-31', status: 'sent' },
    ]);
    const { getEcheancier } = await import('../lettrage-comptable');
    const result = getEcheancier('c-1');
    expect(result.totalEchu).toBe(100000);
    expect(result.echues).toHaveLength(1);
    expect(result.aEchoir).toBe(200000);
  });
});
