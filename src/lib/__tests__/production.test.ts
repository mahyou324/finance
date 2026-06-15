import { describe, it, expect, beforeEach } from 'vitest';
import { getBOMs, createBOM, getWorkOrders, createWorkOrder, completeWorkOrder } from '@/lib/production';
import { localDatabase } from '@/lib/database';

beforeEach(() => { localStorage.clear(); });

describe('Production — BOM', () => {
  it('getBOMs retourne liste vide initialement', () => {
    expect(getBOMs()).toEqual([]);
  });

  it('createBOM crée une gamme', () => {
    const bom = createBOM({ product_id: 'p1', product_name: 'Produit A', notes: 'Fabrication A' });
    expect(bom.id).toBeDefined();
    expect(bom.product_name).toBe('Produit A');
    expect(getBOMs()).toHaveLength(1);
  });

  it('createBOM with components', () => {
    const components = [{ product_id: 'c1', product_name: 'Comp1', qty: 2 }, { product_id: 'c2', product_name: 'Comp2', qty: 5 }];
    const bom = createBOM({ product_id: 'p1', product_name: 'Assemblage', components });
    expect(bom.components).toEqual(components);
  });
});

describe('Production — Work Orders', () => {
  it('createWorkOrder crée un OF', () => {
    const bom = createBOM({ product_id: 'p1', product_name: 'BoM Test' });
    const wo = createWorkOrder({ bom_id: bom.id, product_name: 'Prod', qty: 10 });
    expect(wo.id).toBeDefined();
    expect(wo.bom_id).toBe(bom.id);
    expect(wo.qty).toBe(10);
    expect(getWorkOrders()).toHaveLength(1);
  });

  it('completeWorkOrder change le statut et renseigne end_date', () => {
    const components = [{ product_id: 'c1', product_name: 'Comp1', qty: 1 }];
    const bom = createBOM({ product_id: 'p1', product_name: 'BoM', components });
    const wo = createWorkOrder({ bom_id: bom.id, product_name: 'Prod', qty: 5 });
    const completed = completeWorkOrder(wo.id);
    expect(completed?.status).toBe('termine');
    expect(completed?.end_date).toBeDefined();
  });

  it('completeWorkOrder retourne null pour ID inexistant', () => {
    expect(completeWorkOrder('invalid-id')).toBeNull();
  });
});
