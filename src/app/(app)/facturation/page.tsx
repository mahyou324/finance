'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Download, Eye, Trash2, Filter, ArrowUpDown } from 'lucide-react';
import { exportToExcelSimple } from '@/lib/export-utils';
import { localDatabase } from '@/lib/database';
import { useToast } from '@/hooks/use-toast';
import { CreateInvoiceDialog } from '@/components/facturation/create-invoice-dialog';
import { InvoiceView } from '@/components/facturation/invoice-view';
import { Pagination } from '@/components/ui/pagination';
import type { DataInvoice } from '@/types';

type Invoice = DataInvoice & { id: any };

const STATUSES = ['Toutes', 'Payée', 'En attente', 'En retard', 'Annulée'];
const statusVariant = (s: string) => s === 'Payée' ? 'secondary' : s === 'En retard' ? 'destructive' : s === 'En attente' ? 'default' : 'outline';

function fm(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }

export default function FacturationPage() {
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Toutes');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [createOpen, setCreateOpen] = useState(false);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    setInvoices(localDatabase.getTable('invoices') as unknown as Invoice[]);
    const handler = () => setInvoices(localDatabase.getTable('invoices') as unknown as Invoice[]);
    window.addEventListener('forsa-db-changed', handler);
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, []);

  const filtered = useMemo(() => {
    let result = [...invoices];
    if (search) { const s = search.toLowerCase(); result = result.filter(i => i.number?.toLowerCase().includes(s) || i.clientName?.toLowerCase().includes(s)); }
    if (statusFilter !== 'Toutes') result = result.filter(i => i.status === statusFilter);
    result.sort((a, b) => sortDir === 'desc' ? new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime() : new Date(a.issueDate).getTime() - new Date(b.issueDate).getTime());
    return result;
  }, [invoices, search, statusFilter, sortDir]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginatedItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  const stats = useMemo(() => ({
    total: invoices.reduce((s, i) => s + (i.totalTTC || 0), 0),
    paid: invoices.filter(i => i.status === 'Payée').reduce((s, i) => s + (i.totalTTC || 0), 0),
    pending: invoices.filter(i => i.status === 'En attente').reduce((s, i) => s + (i.totalTTC || 0), 0),
    overdue: invoices.filter(i => i.status === 'En retard').reduce((s, i) => s + (i.totalTTC || 0), 0),
    count: invoices.length,
  }), [invoices]);

  useEffect(() => { setPage(1); }, [search, statusFilter, sortDir]);

  const handleAddInvoice = () => {
    setInvoices(localDatabase.getTable('invoices') as unknown as Invoice[]);
    setCreateOpen(false);
    toast({ title: 'Facture créée' });
  };

  const handleDelete = (id: string) => {
    localDatabase.delete('invoices', id);
    setInvoices(localDatabase.getTable('invoices') as unknown as Invoice[]);
    toast({ title: 'Facture supprimée' });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline">Facturation</h1>
          <p className="text-sm text-muted-foreground mt-1">{stats.count} facture(s)</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToExcelSimple(invoices, 'factures')} className="h-9">
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
          <Button size="sm" className="h-9" onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" /> Nouvelle facture</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total</p><p className="text-lg font-bold">{fm(stats.total)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Encaissé</p><p className="text-lg font-bold text-emerald-600">{fm(stats.paid)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">En attente</p><p className="text-lg font-bold text-amber-600">{fm(stats.pending)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">En retard</p><p className="text-lg font-bold text-destructive">{fm(stats.overdue)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9 h-9" placeholder="Rechercher par n° ou client..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <div className="flex gap-1">
              {STATUSES.map(s => (
                <Button key={s} variant={statusFilter === s ? 'default' : 'outline'} size="sm" className="h-9 text-xs px-3" onClick={() => setStatusFilter(s)}>{s}</Button>
              ))}
              <Button variant="ghost" size="sm" className="h-9" onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}>
                <ArrowUpDown className="h-3 w-3 mr-1" />{sortDir === 'desc' ? 'Récent' : 'Ancien'}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead>N°</TableHead><TableHead>Client</TableHead><TableHead>Date</TableHead><TableHead>Montant HT</TableHead><TableHead>Total TTC</TableHead><TableHead>Statut</TableHead><TableHead className="w-[80px]"></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Aucune facture trouvée</TableCell></TableRow>
              ) : paginatedItems.map(inv => (
                <TableRow key={inv.id} className="group">
                  <TableCell className="font-mono text-xs font-medium">{inv.number}</TableCell>
                  <TableCell className="text-sm">{inv.clientName}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(inv.issueDate).toLocaleDateString('fr-FR')}</TableCell>
                  <TableCell className="text-xs font-mono">{fm(inv.totalHT || 0)}</TableCell>
                  <TableCell className="text-sm font-mono font-medium">{fm(inv.totalTTC || 0)}</TableCell>
                  <TableCell><Badge variant={statusVariant(inv.status) as any} className="text-[10px]">{inv.status}</Badge></TableCell>
                  <TableCell>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setViewInvoice(inv)}><Eye className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(inv.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination currentPage={page} totalPages={totalPages} totalItems={filtered.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={s => { setPageSize(s); setPage(1); }} />
        </CardContent>
      </Card>

      <CreateInvoiceDialog open={createOpen} onOpenChange={setCreateOpen} onAddInvoice={handleAddInvoice} />
      {viewInvoice && <InvoiceView invoice={viewInvoice} open={!!viewInvoice} onOpenChange={() => setViewInvoice(null)} />}
    </div>
  );
}