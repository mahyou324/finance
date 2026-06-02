'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { getPurchaseOrders, createPurchaseOrder, receivePurchaseOrder } from '@/lib/achats';
import type { PurchaseOrder } from '@/lib/achats';
import { Plus, Search, Package, Truck, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';
import { Pagination } from '@/components/ui/pagination';

const statusColors: Record<string, string> = { brouillon: 'bg-gray-500', confirme: 'bg-blue-500', recu: 'bg-green-500', annule: 'bg-red-500' };

export default function AchatsPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [form, setForm] = useState({ supplier_id: '', supplier_name: '', notes: '', items: [] as { product_id: string; product_name: string; qty: number; price: number; received: number }[] });

  const load = useCallback(() => {
    setOrders(getPurchaseOrders());
    setSuppliers(localDatabase.getTable('suppliers') as any[]);
    setProducts(localDatabase.getTable('products') as any[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filteredOrders = orders.filter(o => !search || o.ref.toLowerCase().includes(search.toLowerCase()) || o.supplier_name?.toLowerCase().includes(search.toLowerCase()));
  const totalPages = Math.ceil(filteredOrders.length / pageSize);
  const paginatedOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => { setPage(1); }, [search]);

  const addItem = () => setForm(f => ({ ...f, items: [...f.items, { product_id: '', product_name: '', qty: 1, price: 0, received: 0 }] }));

  const handleCreate = () => {
    if (!form.supplier_id) { toast({ title: 'Fournisseur requis', variant: 'destructive' }); return; }
    createPurchaseOrder(form);
    setShowForm(false); setForm({ supplier_id: '', supplier_name: '', notes: '', items: [] }); load();
    toast({ title: 'Bon de commande créé' });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">Achats</h1>
        <Button onClick={() => setShowForm(true)}><Plus className="mr-2 h-4 w-4" />Nouveau BC</Button>
      </div>
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="pl-10" placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {showForm && (
        <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouveau bon de commande <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Fournisseur</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.supplier_id} onChange={e => {
                const s = suppliers.find(s => s.id === e.target.value);
                setForm(f => ({ ...f, supplier_id: e.target.value, supplier_name: s?.name || '' }));
              }}>
                <option value="">Sélectionner...</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Notes</label>
              <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><span className="text-sm font-medium">Articles</span><Button size="sm" variant="outline" onClick={addItem}>+ Ajouter</Button></div>
            {form.items.map((item, i) => (
              <div key={i} className="flex gap-2 items-center">
                <select className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm" value={item.product_id} onChange={e => {
                  const p = products.find(p => p.id === e.target.value);
                  const items = [...form.items]; items[i] = { ...items[i], product_id: e.target.value, product_name: p?.name || '', price: p?.price || 0 };
                  setForm(f => ({ ...f, items }));
                }}>
                  <option value="">Produit...</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <Input type="number" className="w-20" value={item.qty} onChange={e => { const items = [...form.items]; items[i].qty = Number(e.target.value); setForm(f => ({ ...f, items })); }} />
                <Input type="number" className="w-24" value={item.price} onChange={e => { const items = [...form.items]; items[i].price = Number(e.target.value); setForm(f => ({ ...f, items })); }} />
                <Button size="sm" variant="ghost" onClick={() => setForm(f => ({ ...f, items: f.items.filter((_, j) => j !== i) }))}><X className="h-3 w-3" /></Button>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button><Button onClick={handleCreate}>Créer le BC</Button></div>
        </CardContent></Card>
      )}

      <div className="space-y-3">
        {paginatedOrders.map(order => (
          <Card key={order.id}><CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">{order.ref}</span>
                <Badge className={`${statusColors[order.status]} text-white`}>{order.status}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{order.supplier_name} · {order.items.length} articles · {order.total.toLocaleString()} DZD</p>
              <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString('fr-FR')}</p>
            </div>
            <div className="flex gap-2">
              {order.status !== 'recu' && order.status !== 'annule' && (
                <Button size="sm" variant="outline" onClick={() => {
                  const items = order.items.map(i => ({ product_id: i.product_id, qty: i.qty - (i.received || 0), price: i.price }));
                  receivePurchaseOrder(order.id, items);
                  load(); toast({ title: 'Réception enregistrée' });
                }}><Truck className="mr-1 h-3 w-3" />Réceptionner</Button>
              )}
            </div>
          </CardContent></Card>
        ))}
      </div>
      <Pagination currentPage={page} totalPages={totalPages} totalItems={filteredOrders.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={s => { setPageSize(s); setPage(1); }} />
    </div>
  );
}
