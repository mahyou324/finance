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

describe('Stock Valuation', () => {
  beforeEach(() => { localStorage.clear(); });

  it('should return default entrepot when none exist', async () => {
    const { getEntrepots } = await import('../stock-valuation');
    const entrepots = getEntrepots();
    expect(entrepots).toHaveLength(1);
    expect(entrepots[0].code).toBe('PRINCIPAL');
  });

  it('should create and list entrepots', async () => {
    const { getEntrepots, saveEntrepot } = await import('../stock-valuation');
    saveEntrepot({ id: 'ent-002', code: 'ANNEXE', nom: 'Entrepôt Annexe', adresse: 'Alger', responsable: 'Ali', actif: true, company_id: '', created_at: '', updated_at: '' });
    const entrepots = getEntrepots();
    expect(entrepots.length).toBeGreaterThanOrEqual(2);
  });

  it('should delete entrepot', async () => {
    const { getEntrepots, deleteEntrepot } = await import('../stock-valuation');
    const before = getEntrepots().length;
    deleteEntrepot('ent-001');
    const after = getEntrepots().length;
    expect(after).toBe(before - 1);
  });

  it('should calculate CUMP valuation', async () => {
    store['forsa_finance_products'] = JSON.stringify([{ id: 'prod-1', name: 'Test Product', sku: 'TST-001' }]);
    store['forsa_finance_stock_movements'] = JSON.stringify([
      { id: 'mvt-1', product_id: 'prod-1', movement_type: 'in', quantity: 100, unit_price: 500, created_at: '2025-01-01' },
      { id: 'mvt-2', product_id: 'prod-1', movement_type: 'out', quantity: 30, unit_price: 500, created_at: '2025-06-01' },
    ]);
    const { valoriserStockCUMP } = await import('../stock-valuation');
    const result = valoriserStockCUMP('prod-1');
    expect(result.quantiteTotale).toBe(70);
    expect(result.coutUnitaire).toBe(500);
    expect(result.valeurTotale).toBe(35000);
  });

  it('should calculate FIFO valuation', async () => {
    store['forsa_finance_products'] = JSON.stringify([{ id: 'prod-1', name: 'Test', sku: 'TST-001' }]);
    store['forsa_finance_stock_movements'] = JSON.stringify([
      { id: 'mvt-1', product_id: 'prod-1', movement_type: 'in', quantity: 100, unit_price: 400, created_at: '2025-01-01' },
      { id: 'mvt-2', product_id: 'prod-1', movement_type: 'in', quantity: 100, unit_price: 600, created_at: '2025-06-01' },
      { id: 'mvt-3', product_id: 'prod-1', movement_type: 'out', quantity: 150, unit_price: 0, created_at: '2025-07-01' },
    ]);
    const { valoriserStockFIFO } = await import('../stock-valuation');
    const result = valoriserStockFIFO('prod-1');
    expect(result.quantiteTotale).toBe(50);
    expect(result.coutUnitaire).toBe(600);
    expect(result.valeurTotale).toBe(30000);
  });

  it('should calculate global valuation', async () => {
    store['forsa_finance_products'] = JSON.stringify([{ id: 'prod-1', name: 'Test', sku: 'TST-001', quantity: 10, price: 1000 }]);
    store['forsa_finance_stock_movements'] = JSON.stringify([
      { id: 'mvt-1', product_id: 'prod-1', movement_type: 'in', quantity: 10, unit_price: 1000, created_at: '2025-01-01' },
    ]);
    const { getValorisationGlobale } = await import('../stock-valuation');
    const result = getValorisationGlobale();
    expect(result.produitsValorises).toBe(1);
    expect(result.coutTotal).toBe(10000);
  });
});
