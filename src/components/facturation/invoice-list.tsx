'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, PlusCircle, Printer, Eye, Trash2, Loader2 } from "lucide-react";
import type { DataInvoice } from '@/types';
import { CreateInvoiceDialog } from './create-invoice-dialog';
import { InvoiceView } from './invoice-view';
import { localDatabase } from '@/lib/database';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';
import { formatCurrency } from '@/lib/currency';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const getStatusVariant = (status: 'Payée' | 'En attente' | 'En retard'): 'secondary' | 'default' | 'destructive' => {
  switch (status) {
    case 'Payée': return 'secondary';
    case 'En attente': return 'default';
    case 'En retard': return 'destructive';
  }
};

export function InvoiceList() {
  const [invoices, setInvoices] = useState<DataInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [viewingInvoice, setViewingInvoice] = useState<DataInvoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const { toast } = useToast();

  const loadInvoices = useCallback(() => {
    try {
      setLoading(true);
      const raw = localDatabase.findAll('invoices');
      const sorted = (raw as unknown as DataInvoice[]).sort(
        (a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime()
      );
      setInvoices(sorted);
    } catch (err) {
      logger.error('InvoiceList: load failed', { err });
      toast({ title: 'Erreur', description: 'Impossible de charger les factures.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadInvoices(); window.addEventListener('forsa-db-changed', loadInvoices); return () => window.removeEventListener('forsa-db-changed', loadInvoices); }, [loadInvoices]);

  const handleAddInvoice = (newInvoiceData: Omit<DataInvoice, 'id' | 'status' | 'number'>) => {
    try {
      const nextNum = invoices.length + 1;
      const year = new Date().getFullYear();
      const month = String(new Date().getMonth() + 1).padStart(2, '0');
      const newInvoice = {
        ...newInvoiceData,
        id: `inv-${Date.now()}`,
        number: `FACT-${year}-${month}-${String(nextNum).padStart(4, '0')}`,
        status: 'En attente' as const,
        company_id: 'default-company',
      };
      localDatabase.insert('invoices', newInvoice as any);
      toast({ title: 'Succès', description: `Facture ${newInvoice.number} créée.` });
      loadInvoices();
    } catch (err) {
      logger.error('InvoiceList: add failed', { err });
      toast({ title: 'Erreur', description: 'Impossible de créer la facture.', variant: 'destructive' });
    }
  };

  const handleDeleteInvoice = (id: string) => {
    try {
      localDatabase.delete('invoices', id);
      toast({ title: 'Succès', description: 'Facture supprimée.' });
      loadInvoices();
    } catch (err) {
      logger.error('InvoiceList: delete failed', { err });
      toast({ title: 'Erreur', description: 'Suppression impossible.', variant: 'destructive' });
    }
  };

  // KPIs
  const totalTTC = invoices.reduce((s, i) => s + i.totalTTC, 0);
  const paid = invoices.filter(i => i.status === 'Payée').length;
  const pending = invoices.filter(i => i.status === 'En attente').length;
  const overdue = invoices.filter(i => i.status === 'En retard').length;

  return (
    <>
      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-4 mb-4">
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">Total TTC facturé</div>
          <div className="text-2xl font-bold mt-1">{totalTTC.toLocaleString('fr-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DZD</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">Factures payées</div>
          <div className="text-2xl font-bold mt-1 text-green-500">{paid}</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">En attente</div>
          <div className="text-2xl font-bold mt-1 text-primary">{pending}</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">En retard</div>
          <div className="text-2xl font-bold mt-1 text-destructive">{overdue}</div>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Liste des Factures</CardTitle>
            <CardDescription>Affichez et gérez les factures — {invoices.length} facture(s)</CardDescription>
          </div>
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Créer une facture
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-muted-foreground mb-3">Aucune facture.</p>
              <Button variant="outline" onClick={() => setIsCreateDialogOpen(true)}>
                <PlusCircle className="mr-2 h-4 w-4" />Créer la première facture
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Numéro</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Date d&apos;émission</TableHead>
                  <TableHead>Échéance</TableHead>
                  <TableHead className="text-right">Montant TTC</TableHead>
                  <TableHead>Devise</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={String(invoice.id)}>
                    <TableCell className="font-medium font-mono">{invoice.number}</TableCell>
                    <TableCell>{invoice.clientName}</TableCell>
                    <TableCell>{invoice.issueDate}</TableCell>
                    <TableCell className={invoice.status === 'En retard' ? 'text-destructive font-medium' : ''}>
                      {invoice.dueDate}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      {formatCurrency(invoice.totalTTC, (invoice as any).currency)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">{(invoice as any).currency || 'DZD'}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(invoice.status)}>{invoice.status}</Badge>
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
                          <DropdownMenuItem onClick={() => setViewingInvoice(invoice)}>
                            <Eye className="mr-2 h-4 w-4" />Voir la facture
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setViewingInvoice(invoice)}>
                            <Printer className="mr-2 h-4 w-4" />Imprimer / PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => setDeleteTarget(String(invoice.id))}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />Supprimer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateInvoiceDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onAddInvoice={handleAddInvoice}
      />

      {viewingInvoice && (
        <InvoiceView
          invoice={viewingInvoice}
          open={!!viewingInvoice}
          onOpenChange={(open: boolean) => { if (!open) setViewingInvoice(null); }}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>Cette action est irréversible. La facture sera définitivement supprimée.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteTarget) handleDeleteInvoice(deleteTarget); setDeleteTarget(null); }}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
