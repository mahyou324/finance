import { localDatabase } from './database';

const TABLE = 'purchase_orders';
const RECEPTION_TABLE = 'purchase_receptions';

export interface PurchaseOrder {
  id: string; ref: string; supplier_id: string; supplier_name: string;
  status: 'brouillon' | 'confirme' | 'recu' | 'annule';
  items: { product_id: string; product_name: string; qty: number; price: number; received: number }[];
  total: number; tax: number; notes: string;
  created_at: string; updated_at: string; received_at?: string;
}

export function getPurchaseOrders(): PurchaseOrder[] {
  return localDatabase.getTable(TABLE) as PurchaseOrder[];
}

export function createPurchaseOrder(data: Partial<PurchaseOrder>): PurchaseOrder {
  const ref = `BC-${Date.now().toString(36).toUpperCase()}`;
  const total = (data.items || []).reduce((a, i) => a + i.qty * i.price, 0);
  const po = { ...data, id: `po-${Date.now()}`, ref, status: 'brouillon', total, tax: total * 0.19, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as PurchaseOrder;
  return localDatabase.insert(TABLE, po as any) as PurchaseOrder;
}

export function receivePurchaseOrder(id: string, items: { product_id: string; qty: number; price: number }[]): PurchaseOrder | null {
  const po = localDatabase.findById(TABLE, id) as PurchaseOrder | null;
  if (!po) return null;
  po.items.forEach(i => {
    const match = items.find(m => m.product_id === i.product_id);
    if (match) i.received = (i.received || 0) + match.qty;
  });
  po.status = po.items.every(i => i.received >= i.qty) ? 'recu' : po.status;
  if (po.status === 'recu') po.received_at = new Date().toISOString();
  const updated = localDatabase.update(TABLE, id, { items: po.items, status: po.status, received_at: po.received_at, updated_at: new Date().toISOString() });
  items.forEach(item => {
    const products = localDatabase.getTable('products') as any[];
    const product = products.find((p: any) => p.id === item.product_id);
    if (product) {
      const stock = (product.stock || 0) + item.qty;
      localDatabase.update('products', item.product_id, { stock, updated_at: new Date().toISOString() });
      localDatabase.insert('stock_movements', { id: `sm-${Date.now()}`, product_id: item.product_id, type: 'in', qty: item.qty, reason: `Réception BC ${po.ref}`, created_at: new Date().toISOString() } as any);
    }
  });
  return updated as unknown as PurchaseOrder;
}
