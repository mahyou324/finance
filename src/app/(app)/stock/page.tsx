'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProductList } from '@/components/stock/product-list';
import { StockMovements } from '@/components/stock/stock-movements';
import { StockReports } from '@/components/stock/stock-reports';
import { Package, ArrowLeftRight, FileText, Download, Warehouse, Calculator } from 'lucide-react';
import { exportToExcelSimple } from '@/lib/export-utils';
import { localDatabase } from '@/lib/database';
import { STOCK_CONFIG, TABLES } from '@/lib/config';
import { getEntrepots, getValorisationGlobale } from '@/lib/stock-valuation';

function fm(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }

export default function StockPage() {
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState<any[]>([]);
  const [entrepots, setEntrepots] = useState<any[]>([]);
  const [valorisation, setValorisation] = useState<any>(null);

  useEffect(() => {
    setProducts(localDatabase.getTable(TABLES.PRODUCTS));
    setEntrepots(getEntrepots());
    setValorisation(getValorisationGlobale());
    const handler = () => {
      setProducts(localDatabase.getTable(TABLES.PRODUCTS));
      setValorisation(getValorisationGlobale());
    };
    window.addEventListener('forsa-db-changed', handler);
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, []);

  const stats = useMemo(() => ({
    total: products.reduce((s, p) => s + (p.price || 0) * (p.quantity || 0), 0),
    count: products.length,
    lowStock: products.filter(p => (p.quantity || 0) > 0 && (p.quantity || 0) < STOCK_CONFIG.LOW_STOCK_THRESHOLD).length,
    outOfStock: products.filter(p => (p.quantity || 0) === 0).length,
  }), [products]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline">Stock</h1>
          <p className="text-sm text-muted-foreground mt-1">{stats.count} référence(s) - {entrepots.length} entrepôt(s)</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToExcelSimple(products, 'stock')} className="h-9" aria-label="Exporter le stock">
            <Download className="mr-2 h-4 w-4" /> Exporter
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Valeur (coût)</p><p className="text-lg font-bold">{fm(stats.total)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Valeur CUMP</p><p className="text-lg font-bold">{fm(valorisation?.valeurCUMP || 0)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Références</p><p className="text-lg font-bold">{stats.count}</p></CardContent></Card>
        <Card><CardContent className="p-4 border-l-4 border-amber-500"><p className="text-xs text-muted-foreground">Stock faible</p><p className="text-lg font-bold">{stats.lowStock}</p></CardContent></Card>
        <Card><CardContent className="p-4 border-l-4 border-destructive"><p className="text-xs text-muted-foreground">Rupture</p><p className="text-lg font-bold">{stats.outOfStock}</p></CardContent></Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full sm:w-auto grid grid-cols-5 sm:inline-flex">
          <TabsTrigger value="products"><Package className="mr-2 h-4 w-4" />Produits</TabsTrigger>
          <TabsTrigger value="movements"><ArrowLeftRight className="mr-2 h-4 w-4" />Mouvements</TabsTrigger>
          <TabsTrigger value="reports"><FileText className="mr-2 h-4 w-4" />Rapports</TabsTrigger>
          <TabsTrigger value="valorisation"><Calculator className="mr-2 h-4 w-4" />Valorisation</TabsTrigger>
          <TabsTrigger value="entrepots"><Warehouse className="mr-2 h-4 w-4" />Entrepôts</TabsTrigger>
        </TabsList>
        <TabsContent value="products"><ProductList /></TabsContent>
        <TabsContent value="movements"><StockMovements /></TabsContent>
        <TabsContent value="reports"><StockReports /></TabsContent>
        <TabsContent value="valorisation">
          <div className="space-y-4">
            <Card><CardContent className="p-6">
              <h3 className="font-semibold mb-2">Valorisation globale du stock</h3>
              <div className="grid grid-cols-3 gap-4">
                <div><p className="text-xs text-muted-foreground">Méthode CUMP</p><p className="text-xl font-bold text-blue-600">{fm(valorisation?.valeurCUMP || 0)}</p></div>
                <div><p className="text-xs text-muted-foreground">Méthode FIFO</p><p className="text-xl font-bold text-green-600">{fm(valorisation?.valeurFIFO || 0)}</p></div>
                <div><p className="text-xs text-muted-foreground">Coût d'achat</p><p className="text-xl font-bold text-orange-600">{fm(valorisation?.coutTotal || 0)}</p></div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">{valorisation?.produitsValorises || 0} produits valorisés, {valorisation?.produitsSansStock || 0} sans stock</p>
            </CardContent></Card>
          </div>
        </TabsContent>
        <TabsContent value="entrepots">
          <Card><CardContent className="p-6">
            <h3 className="font-semibold mb-4">Gestion des entrepôts</h3>
            <div className="space-y-2">
              {entrepots.map((e: any) => (
                <div key={e.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium">{e.nom}</p>
                    <p className="text-xs text-muted-foreground">{e.code} - {e.adresse}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded ${e.actif ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {e.actif ? 'Actif' : 'Inactif'}
                  </span>
                </div>
              ))}
              {entrepots.length === 0 && <p className="text-sm text-muted-foreground">Aucun entrepôt configuré</p>}
            </div>
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
