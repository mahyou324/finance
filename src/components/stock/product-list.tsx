
'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MoreHorizontal, PlusCircle, Pencil, PackagePlus, Trash2, Loader2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Pagination } from '@/components/ui/pagination';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { AdjustStockDialog } from './adjust-stock-dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { localDatabase } from '@/lib/database';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';
import { STOCK_CONFIG } from '@/lib/config';
type Product = {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  tvaRate: number;
  quantity: number;
  imageUrl?: string;
  unitsPerCarton: number;
  cartonsPerPalette: number;
  company_id: string;
};

const CATEGORIES = ['Matériel Informatique', 'Logiciels', 'Fournitures de bureau', 'Électronique', 'Mobilier', 'Autre'];

const formatCurrency = (amount: number) =>
  amount.toLocaleString('fr-DZ', { style: 'decimal', minimumFractionDigits: 2, maximumFractionDigits: 2 });

const getStockVariant = (quantity: number): 'destructive' | 'secondary' | 'default' => {
  if (quantity === 0) return 'destructive';
  if (quantity < STOCK_CONFIG.LOW_STOCK_THRESHOLD) return 'secondary';
  return 'default';
};

const formatStockDisplay = (totalUnits: number, unitsPerCarton: number, cartonsPerPalette: number) => {
  if (totalUnits === 0) return "0 Unités";
  const unitsPerPalette = cartonsPerPalette * unitsPerCarton;
  let rem = totalUnits;
  const palettes = Math.floor(rem / unitsPerPalette); rem %= unitsPerPalette;
  const cartons = Math.floor(rem / unitsPerCarton); rem %= unitsPerCarton;
  const units = rem;
  const parts: string[] = [];
  if (palettes > 0) parts.push(`${palettes} Palette(s)`);
  if (cartons > 0) parts.push(`${cartons} Carton(s)`);
  if (units > 0) parts.push(`${units} Unité(s)`);
  return parts.join(', ') || '0 Unités';
};

const emptyForm = (): Partial<Product> => ({
  sku: '', name: '', category: 'Matériel Informatique',
  price: 0, tvaRate: 0.19, quantity: 0,
  unitsPerCarton: 1, cartonsPerPalette: 1, company_id: 'default-company',
});

export function ProductList() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdjustDialogOpen, setIsAdjustDialogOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<Product>>(emptyForm());
  const [isEditing, setIsEditing] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const { toast } = useToast();

    const loadProducts = useCallback(() => {
    try {
      setLoading(true);
      const raw = localDatabase.findAll('products');
      setProducts(raw as unknown as Product[]);
    } catch (err) {
      logger.error('ProductList: load failed', { err });
      toast({ title: 'Erreur', description: 'Impossible de charger les produits.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const handleOpenAdd = () => { setEditingProduct(emptyForm()); setIsEditing(false); setIsFormOpen(true); };
  const handleOpenEdit = (p: Product) => { setEditingProduct({ ...p }); setIsEditing(true); setIsFormOpen(true); };

  const handleSave = () => {
    if (!editingProduct.sku || !editingProduct.name) {
      toast({ title: 'Validation', description: 'SKU et nom sont obligatoires.', variant: 'destructive' }); return;
    }
    try {
      if (isEditing && editingProduct.id) {
        localDatabase.update('products', editingProduct.id, editingProduct as Record<string, unknown>);
        toast({ title: 'Succès', description: 'Produit modifié.' });
      } else {
        localDatabase.insert('products', { ...editingProduct, id: `prod-${Date.now()}` } as any);
        toast({ title: 'Succès', description: 'Produit ajouté.' });
      }
      setIsFormOpen(false);
      loadProducts();
    } catch (err) {
      logger.error('ProductList: save failed', { err });
      toast({ title: 'Erreur', description: 'Impossible de sauvegarder.', variant: 'destructive' });
    }
  };

  const handleDelete = (id: string) => {
    try {
      localDatabase.delete('products', id);
      loadProducts();
      toast({ title: 'Succès', description: 'Produit supprimé.' });
    } catch (err) {
      logger.error('ProductList: delete failed', { err });
      toast({ title: 'Erreur', description: 'Suppression impossible.', variant: 'destructive' });
    }
  };

  const handleAdjustStock = (_productId: string, _adjustment: number) => {
    loadProducts();
  };

  const totalValue = products.reduce((s, p) => s + p.price * p.quantity, 0);
  const lowStock = products.filter(p => p.quantity > 0 && p.quantity < STOCK_CONFIG.LOW_STOCK_THRESHOLD).length;
  const outOfStock = products.filter(p => p.quantity === 0).length;

  const totalPages = Math.ceil(products.length / pageSize);
  const paginatedItems = products.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => { setPage(1); }, [products.length]);

  return (
    <TooltipProvider>
      <div className="grid gap-4 md:grid-cols-3 mb-4">
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">Valeur totale du stock</div>
          <div className="text-2xl font-bold mt-1">{formatCurrency(totalValue)} DZD</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">Articles en faible stock (&lt;{STOCK_CONFIG.LOW_STOCK_THRESHOLD})</div>
          <div className="text-2xl font-bold mt-1 text-yellow-500">{lowStock}</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">Articles en rupture</div>
          <div className="text-2xl font-bold mt-1 text-destructive">{outOfStock}</div>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Inventaire des Produits</CardTitle>
            <CardDescription>Liste complète des articles en stock — {products.length} référence(s)</CardDescription>
          </div>
          <Button onClick={handleOpenAdd}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Ajouter un produit
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-muted-foreground mb-3">Aucun produit en stock.</p>
              <Button variant="outline" onClick={handleOpenAdd}><PlusCircle className="mr-2 h-4 w-4" />Ajouter le premier produit</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produit</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead className="text-right">Prix U. HT</TableHead>
                  <TableHead className="text-right">TVA</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="text-right">Valeur totale</TableHead>
                  <TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedItems.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10 rounded-md">
                          <AvatarFallback className="rounded-md text-xs">{product.name.substring(0, 2)}</AvatarFallback>
                        </Avatar>
                        <div>
                          {product.name}
                          <div className="text-sm text-muted-foreground">SKU: {product.sku}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{product.category}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(product.price)} DZD</TableCell>
                    <TableCell className="text-right">{(product.tvaRate * 100).toFixed(0)}%</TableCell>
                    <TableCell className="text-right">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge variant={getStockVariant(product.quantity)} className="cursor-help">
                            {product.quantity} unités
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{formatStockDisplay(product.quantity, product.unitsPerCarton, product.cartonsPerPalette)}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      {formatCurrency(product.price * product.quantity)} DZD
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">Ouvrir le menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setIsAdjustDialogOpen(true); }}>
                            <PackagePlus className="mr-2 h-4 w-4" />
                            Ajuster le stock
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleOpenEdit(product)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Modifier le produit
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onClick={() => setDeleteId(product.id)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Supprimer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {!loading && <Pagination currentPage={page} totalPages={totalPages} totalItems={products.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={s => { setPageSize(s); setPage(1); }} />}
        </CardContent>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{isEditing ? 'Modifier le produit' : 'Ajouter un produit'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="prod-sku">SKU *</Label>
                <Input id="prod-sku" value={editingProduct.sku || ''} onChange={e => setEditingProduct(p => ({ ...p, sku: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="prod-name">Nom *</Label>
                <Input id="prod-name" value={editingProduct.name || ''} onChange={e => setEditingProduct(p => ({ ...p, name: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="prod-cat">Catégorie</Label>
              <Select value={editingProduct.category || 'Autre'} onValueChange={v => setEditingProduct(p => ({ ...p, category: v }))}>
                <SelectTrigger id="prod-cat"><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="prod-price">Prix unitaire HT (DZD)</Label>
                <Input id="prod-price" type="number" min="0" value={editingProduct.price || 0} onChange={e => setEditingProduct(p => ({ ...p, price: parseFloat(e.target.value) || 0 }))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="prod-tva">Taux TVA</Label>
                <Select value={String(editingProduct.tvaRate ?? 0.19)} onValueChange={v => setEditingProduct(p => ({ ...p, tvaRate: parseFloat(v) }))}>
                  <SelectTrigger id="prod-tva"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.19">19%</SelectItem>
                    <SelectItem value="0.09">9%</SelectItem>
                    <SelectItem value="0">Exonéré (0%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="prod-qty">Qté initiale</Label>
                <Input id="prod-qty" type="number" min="0" value={editingProduct.quantity || 0} onChange={e => setEditingProduct(p => ({ ...p, quantity: parseInt(e.target.value) || 0 }))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="prod-upc">Unités/Carton</Label>
                <Input id="prod-upc" type="number" min="1" value={editingProduct.unitsPerCarton || 1} onChange={e => setEditingProduct(p => ({ ...p, unitsPerCarton: parseInt(e.target.value) || 1 }))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="prod-cpp">Cartons/Palette</Label>
                <Input id="prod-cpp" type="number" min="1" value={editingProduct.cartonsPerPalette || 1} onChange={e => setEditingProduct(p => ({ ...p, cartonsPerPalette: parseInt(e.target.value) || 1 }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsFormOpen(false)}>Annuler</Button>
            <Button onClick={handleSave}>{isEditing ? 'Enregistrer' : 'Ajouter'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>Cette action est irréversible.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteId(null)}>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteId) handleDelete(deleteId); setDeleteId(null); }}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {selectedProduct && (
        <AdjustStockDialog
          open={isAdjustDialogOpen}
          onOpenChange={setIsAdjustDialogOpen}
          product={selectedProduct as any}
          onAdjustStock={(id, adj) => handleAdjustStock(String(id), adj)}
        />
      )}
    </TooltipProvider>
  );
}
