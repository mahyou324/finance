import { localDatabase } from './database';

const BOM_TABLE = 'boms';
const WO_TABLE = 'work_orders';

export interface BillOfMaterial {
  id: string; product_id: string; product_name: string;
  components: { product_id: string; product_name: string; qty: number }[];
  output_qty: number; notes: string;
  created_at: string; updated_at: string;
}

export interface WorkOrder {
  id: string; ref: string; bom_id: string; product_name: string;
  qty: number; status: 'planifie' | 'en_cours' | 'termine' | 'annule';
  start_date?: string; end_date?: string; notes: string;
  created_at: string; updated_at: string;
}

export function getBOMs(): BillOfMaterial[] {
  return localDatabase.getTable(BOM_TABLE) as BillOfMaterial[];
}

export function createBOM(data: Partial<BillOfMaterial>): BillOfMaterial {
  const bom = { ...data, id: `bom-${Date.now()}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as BillOfMaterial;
  return localDatabase.insert(BOM_TABLE, bom as any) as BillOfMaterial;
}

export function getWorkOrders(): WorkOrder[] {
  return localDatabase.getTable(WO_TABLE) as WorkOrder[];
}

export function createWorkOrder(data: Partial<WorkOrder>): WorkOrder {
  const ref = `OF-${Date.now().toString(36).toUpperCase()}`;
  const wo = { ...data, id: `wo-${Date.now()}`, ref, status: 'planifie', created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as WorkOrder;
  return localDatabase.insert(WO_TABLE, wo as any) as WorkOrder;
}

export function completeWorkOrder(id: string): WorkOrder | null {
  const wo = localDatabase.findById(WO_TABLE, id) as WorkOrder | null;
  if (!wo) return null;
  const bom = localDatabase.findById(BOM_TABLE, wo.bom_id) as BillOfMaterial | null;
  if (bom) {
    const allProducts = localDatabase.getTable('products') as any[];
    for (const comp of bom.components) {
      const product = allProducts.find((p: any) => p.id === comp.product_id);
      if (product) {
        const consumed = comp.qty * wo.qty;
        localDatabase.update('products', comp.product_id, { stock: Math.max(0, (product.stock || 0) - consumed), updated_at: new Date().toISOString() });
        localDatabase.insert('stock_movements', { id: `sm-${Date.now()}`, product_id: comp.product_id, type: 'out', qty: consumed, reason: `Fabrication ${wo.ref}`, created_at: new Date().toISOString() } as any);
      }
    }
    const finished = allProducts.find((p: any) => p.id === bom.product_id);
    if (finished) {
      localDatabase.update('products', bom.product_id, { stock: (finished.stock || 0) + wo.qty, updated_at: new Date().toISOString() });
    }
  }
  const updated = localDatabase.update(WO_TABLE, id, { status: 'termine', end_date: new Date().toISOString(), updated_at: new Date().toISOString() });
  return updated as unknown as WorkOrder;
}
