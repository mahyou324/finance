'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProductList } from '@/components/stock/product-list';
import { StockMovements } from '@/components/stock/stock-movements';
import { StockReports } from '@/components/stock/stock-reports';
import { Package, Boxes, ArrowLeftRight, FileText, Download, Search, AlertTriangle, PackageCheck } from 'lucide-react';
import { exportToExcelSimple } from '@/lib/export-utils';
import { localDatabase } from '@/lib/database';
import { STOCK_CONFIG } from '@/lib/config';

function fm(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }

export default function StockPage() {
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    setProducts(localDatabase.getTable('products'));
    const handler = () => setProducts(localDatabase.getTable('products'));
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
          <p className="text-sm text-muted-foreground mt-1">{stats.count} référence(s)</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToExcelSimple(products, 'stock')} className="h-9">
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Valeur du stock</p><p className="text-lg font-bold">{fm(stats.total)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Références</p><p className="text-lg font-bold">{stats.count}</p></CardContent></Card>
        <Card><CardContent className="p-4 border-l-4 border-amber-500"><p className="text-xs text-muted-foreground">Stock faible</p><p className="text-lg font-bold">{stats.lowStock}</p></CardContent></Card>
        <Card><CardContent className="p-4 border-l-4 border-destructive"><p className="text-xs text-muted-foreground">Rupture</p><p className="text-lg font-bold">{stats.outOfStock}</p></CardContent></Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex">
          <TabsTrigger value="products"><Package className="mr-2 h-4 w-4" />Produits</TabsTrigger>
          <TabsTrigger value="movements"><ArrowLeftRight className="mr-2 h-4 w-4" />Mouvements</TabsTrigger>
          <TabsTrigger value="reports"><FileText className="mr-2 h-4 w-4" />Rapports</TabsTrigger>
        </TabsList>
        <TabsContent value="products"><ProductList /></TabsContent>
        <TabsContent value="movements"><StockMovements /></TabsContent>
        <TabsContent value="reports"><StockReports /></TabsContent>
      </Tabs>
    </div>
  );
}