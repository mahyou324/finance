'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, PlusCircle, Printer, Eye, Trash2, Loader2, CheckCircle2, Clock, AlertTriangle, Search } from "lucide-react";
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
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Toutes');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { toast } = useToast();

  const STATUSES = ['Toutes', 'Payée', 'En attente', 'En retard'];

  const loadInvoices = useCallback(() => {
    try {
      setLoading(true);
      const all = localDatabase.findAll('invoices') as any[];
      const today = new Date();
      all.forEach(inv => {
        if (inv.status === 'En attente' && new Date(inv.dueDate) < today) {
          localDatabase.update('invoices', String(inv.id), { status: 'En retard' });
        }
      });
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

  const handleAddInvoice = (_data?: any) => { loadInvoices(); };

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

  const handlePrintPdf = async (invoice: DataInvoice) => {
    try {
      const { downloadInvoicePDF } = await import('@/lib/invoice-pdf');
      await downloadInvoicePDF(invoice);
      toast({ title: 'Succès', description: `PDF ${invoice.number} téléchargé.` });
    } catch (err) {
      logger.error('handlePrintPdf failed', { err });
      toast({ title: 'Erreur PDF', description: 'Impossible de générer le PDF.', variant: 'destructive' });
    }
  };

  const handleCreateAvoir = async (originalInvoice: DataInvoice) => {
    const { generateCreditNoteNumber } = await import('@/lib/invoice-number');
    const invoices = localDatabase.getTable('invoices') as any[];
    const existingNumbers = invoices.map((i: any) => i.number).filter(Boolean);
    const avoirNumber = generateCreditNoteNumber(existingNumbers);
    const avoir = {
      ...originalInvoice,
      id: `avoir-${Date.now()}`,
      number: avoirNumber,
      type: 'avoir',
      originalInvoiceNumber: originalInvoice.number,
      status: 'émise',
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    };
    localDatabase.insert('invoices', {
      ...avoir,
      items: originalInvoice.items.map((item, i) => ({ ...item, id: i + 1 })),
      company_id: 'default-company',
    });
    toast({ title: 'Succès', description: `Avoir ${avoirNumber} créé.` });
    loadInvoices();
    window.dispatchEvent(new CustomEvent('forsa-db-changed'));
  };

  // Filtrage + tri
  const filtered = useMemo(() => {
    let result = [...invoices];
    if (search) { const s = search.toLowerCase(); result = result.filter(i => i.number?.toLowerCase().includes(s) || i.clientName?.toLowerCase().includes(s)); }
    if (statusFilter !== 'Toutes') result = result.filter(i => i.status === statusFilter);
    return result;
  }, [invoices, search, statusFilter]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginatedItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => { setPage(1); }, [search, statusFilter]);

  // KPIs mémoïsés
  const kpis = useMemo(() => ({
    totalTTC: invoices.reduce((s, i) => s + i.totalTTC, 0),
    paid: invoices.filter(i => i.status === 'Payée').length,
    pending: invoices.filter(i => i.status === 'En attente').length,
    overdue: invoices.filter(i => i.status === 'En retard').length,
    count: invoices.length,
  }), [invoices]);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-4 mb-4">
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">Total TTC facturé</div>
          <div className="text-2xl font-bold mt-1">{kpis.totalTTC.toLocaleString('fr-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DZD</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">Factures payées</div>
          <div className="text-2xl font-bold mt-1 text-green-500">{kpis.paid}</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">En attente</div>
          <div className="text-2xl font-bold mt-1 text-primary">{kpis.pending}</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-sm text-muted-foreground">En retard</div>
          <div className="text-2xl font-bold mt-1 text-destructive">{kpis.overdue}</div>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold leading-none tracking-tight font-headline">Liste des Factures</h1>
            <CardDescription>Affichez et gérez les factures — {kpis.count} facture(s)</CardDescription>
          </div>
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Créer une facture
          </Button>
        </CardHeader>
        <CardContent>
          {/* Barre recherche + filtre */}
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Rechercher par numéro ou client..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-muted-foreground mb-3">{search || statusFilter !== 'Toutes' ? 'Aucune facture ne correspond à votre recherche.' : 'Aucune facture.'}</p>
              {!search && statusFilter === 'Toutes' && <Button variant="outline" onClick={() => setIsCreateDialogOpen(true)}>
                <PlusCircle className="mr-2 h-4 w-4" />Créer la première facture
              </Button>}
            </div>
          ) : (
            <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Numéro</TableHead>
                  <TableHead>Type</TableHead>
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
                {paginatedItems.map((invoice) => (
                  <TableRow key={String(invoice.id)}>
                    <TableCell className="font-medium font-mono">{invoice.number}</TableCell>
                    <TableCell>
                      {(invoice as any).type === 'avoir'
                        ? <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-200">Avoir</Badge>
                        : <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-200">Facture</Badge>
                      }
                    </TableCell>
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
                      <Select value={invoice.status} onValueChange={(v) => { localDatabase.update('invoices', String(invoice.id), { status: v as any }); loadInvoices(); }}>
                        <SelectTrigger className={`h-7 w-36 text-xs ${invoice.status === 'Payée' ? 'bg-green-500/10 text-green-600 border-green-200' : invoice.status === 'En retard' ? 'bg-red-500/10 text-red-600 border-red-200' : 'bg-blue-500/10 text-blue-600 border-blue-200'}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="En attente">En attente</SelectItem>
                          <SelectItem value="Payée">Payée</SelectItem>
                          <SelectItem value="En retard">En retard</SelectItem>
                        </SelectContent>
                      </Select>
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
                          <DropdownMenuItem onClick={() => handlePrintPdf(invoice)}>
                            <Printer className="mr-2 h-4 w-4" />Télécharger PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { localDatabase.update('invoices', String(invoice.id), { status: 'Payée' }); loadInvoices(); toast({ title: 'Succès', description: `Facture ${invoice.number} marquée comme payée.` }); }}>
                            <CheckCircle2 className="mr-2 h-4 w-4 text-green-500" />Marquer payée
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { localDatabase.update('invoices', String(invoice.id), { status: 'En attente' }); loadInvoices(); toast({ title: 'Succès', description: `Facture ${invoice.number} remise en attente.` }); }}>
                            <Clock className="mr-2 h-4 w-4 text-amber-500" />Remettre en attente
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { localDatabase.update('invoices', String(invoice.id), { status: 'En retard' }); loadInvoices(); toast({ title: 'Succès', description: `Facture ${invoice.number} marquée en retard.` }); }}>
                            <AlertTriangle className="mr-2 h-4 w-4 text-red-500" />Marquer en retard
                          </DropdownMenuItem>
                          {(invoice as any).type !== 'avoir' && (
                            <DropdownMenuItem onClick={() => handleCreateAvoir(invoice)}>
                              <Printer className="mr-2 h-4 w-4 text-amber-500" />Créer un avoir
                            </DropdownMenuItem>
                          )}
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

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-sm text-muted-foreground">{filtered.length} résultat(s) — page {page}/{totalPages}</span>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Précédent</Button>
                  <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>Suivant</Button>
                </div>
              </div>
            )}
            </>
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
