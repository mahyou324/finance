'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getBOMs, createBOM, getWorkOrders, createWorkOrder, completeWorkOrder } from '@/lib/production';
import type { BillOfMaterial, WorkOrder } from '@/lib/production';
import { Plus, X, Package, Wrench } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';

export default function ProductionPage() {
  const { toast } = useToast();
  const [boms, setBoms] = useState<BillOfMaterial[]>([]);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [showBOMForm, setShowBOMForm] = useState(false);
  const [showWOForm, setShowWOForm] = useState(false);
  const [bomForm, setBomForm] = useState({ product_id: '', product_name: '', output_qty: 1, notes: '', components: [] as { product_id: string; product_name: string; qty: number }[] });
  const [woForm, setWoForm] = useState({ bom_id: '', product_name: '', qty: 1, notes: '' });

  const load = useCallback(() => {
    setBoms(getBOMs());
    setOrders(getWorkOrders());
    setProducts(localDatabase.getTable('products') as any[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold font-headline">Production</h1>
      <Tabs defaultValue="boms">
        <TabsList>
          <TabsTrigger value="boms"><Package className="mr-2 h-4 w-4" />Nomenclatures</TabsTrigger>
          <TabsTrigger value="orders"><Wrench className="mr-2 h-4 w-4" />Ordres de fabrication</TabsTrigger>
        </TabsList>

        <TabsContent value="boms" className="space-y-4">
          <Button onClick={() => setShowBOMForm(true)}><Plus className="mr-2 h-4 w-4" />Nouvelle nomenclature</Button>
          {showBOMForm && (
            <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouvelle nomenclature <Button variant="ghost" size="icon" onClick={() => setShowBOMForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Produit fini</label>
                  <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={bomForm.product_id} onChange={e => {
                    const p = products.find(pr => pr.id === e.target.value);
                    setBomForm(f => ({ ...f, product_id: e.target.value, product_name: p?.name || '' }));
                  }}>
                    <option value="">Sélectionner...</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Qté produite</label>
                  <Input type="number" value={bomForm.output_qty} onChange={e => setBomForm(f => ({ ...f, output_qty: Number(e.target.value) }))} />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between"><span className="text-sm font-medium">Composants</span>
                  <Button size="sm" variant="outline" onClick={() => setBomForm(f => ({ ...f, components: [...f.components, { product_id: '', product_name: '', qty: 1 }] }))}>+ Ajouter</Button>
                </div>
                {bomForm.components.map((comp, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <select className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm" value={comp.product_id} onChange={e => {
                      const p = products.find(pr => pr.id === e.target.value);
                      const comps = [...bomForm.components]; comps[i] = { ...comps[i], product_id: e.target.value, product_name: p?.name || '' };
                      setBomForm(f => ({ ...f, components: comps }));
                    }}>
                      <option value="">Composant...</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <Input type="number" className="w-20" value={comp.qty} onChange={e => { const comps = [...bomForm.components]; comps[i].qty = Number(e.target.value); setBomForm(f => ({ ...f, components: comps })); }} />
                    <Button size="sm" variant="ghost" onClick={() => setBomForm(f => ({ ...f, components: f.components.filter((_, j) => j !== i) }))}><X className="h-3 w-3" /></Button>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowBOMForm(false)}>Annuler</Button>
                <Button onClick={() => { createBOM(bomForm); setShowBOMForm(false); setBomForm({ product_id: '', product_name: '', output_qty: 1, notes: '', components: [] }); load(); toast({ title: 'Nomenclature créée' }); }}>Créer</Button>
              </div>
            </CardContent></Card>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {boms.map(bom => (
              <Card key={bom.id}><CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{bom.product_name}</span>
                  <Badge variant="outline">{bom.components.length} composants</Badge>
                </div>
                <p className="text-xs text-muted-foreground">Produit: {bom.output_qty}x {bom.product_name}</p>
                <div className="text-xs space-y-1">
                  {bom.components.map((c, i) => <p key={i}>{c.qty}x {c.product_name}</p>)}
                </div>
                <Button size="sm" variant="outline" onClick={() => {
                  setWoForm({ bom_id: bom.id, product_name: bom.product_name, qty: 1, notes: '' });
                  setShowWOForm(true);
                }}>Lancer production</Button>
              </CardContent></Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="orders" className="space-y-4">
          {showWOForm && (
            <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouvel ordre de fabrication <Button variant="ghost" size="icon" onClick={() => setShowWOForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="text-sm font-medium">Produit</label><Input value={woForm.product_name} disabled /></div>
                <div><label className="text-sm font-medium">Quantité</label><Input type="number" value={woForm.qty} onChange={e => setWoForm(f => ({ ...f, qty: Number(e.target.value) }))} /></div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowWOForm(false)}>Annuler</Button>
                <Button onClick={() => { createWorkOrder(woForm); setShowWOForm(false); setWoForm({ bom_id: '', product_name: '', qty: 1, notes: '' }); load(); toast({ title: 'OF créé' }); }}>Lancer</Button>
              </div>
            </CardContent></Card>
          )}
          <div className="space-y-3">
            {orders.map(o => (
              <Card key={o.id}><CardContent className="p-4 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{o.ref}</span>
                    <Badge className={o.status === 'termine' ? 'bg-green-500' : o.status === 'en_cours' ? 'bg-blue-500' : o.status === 'annule' ? 'bg-red-500' : 'bg-gray-500'}>{o.status}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{o.product_name} · {o.qty} unités</p>
                </div>
                {o.status === 'planifie' && (
                  <Button size="sm" onClick={() => { completeWorkOrder(o.id); load(); toast({ title: 'OF terminé' }); }}>Terminer</Button>
                )}
              </CardContent></Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
