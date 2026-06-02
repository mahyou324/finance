'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Search, Plus, MoreHorizontal, Download, Building2, Phone, Mail, Edit, Trash2, FileText } from 'lucide-react';
import { exportToExcelSimple } from '@/lib/export-utils';
import { localDatabase } from '@/lib/database';
import { useToast } from '@/hooks/use-toast';
import { Pagination } from '@/components/ui/pagination';

interface Supplier { id: string; name: string; email: string; phone: string; nif: string; rc: string; address: string; website?: string; notes?: string; }

export default function FournisseursPage() {
  const { toast } = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', nif: '', rc: '', address: '', website: '', notes: '' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    setSuppliers(localDatabase.getTable('suppliers') as Supplier[]);
    const handler = () => setSuppliers(localDatabase.getTable('suppliers') as Supplier[]);
    window.addEventListener('forsa-db-changed', handler);
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, []);

  const filtered = useMemo(() => {
    if (!search) return suppliers;
    const s = search.toLowerCase();
    return suppliers.filter(sup => sup.name?.toLowerCase().includes(s) || sup.email?.toLowerCase().includes(s) || sup.nif?.includes(s) || sup.rc?.includes(s));
  }, [suppliers, search]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginatedItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => { setPage(1); }, [search]);

  const handleSave = () => {
    if (!form.name.trim()) { toast({ title: 'Nom requis', variant: 'destructive' }); return; }
    if (editing) {
      localDatabase.update('suppliers', editing.id, form as any);
      toast({ title: 'Fournisseur modifié' });
    } else {
      localDatabase.insert('suppliers', { id: crypto.randomUUID(), ...form });
      toast({ title: 'Fournisseur ajouté' });
    }
    setSuppliers(localDatabase.getTable('suppliers') as Supplier[]);
    setOpen(false);
    setEditing(null);
    setForm({ name: '', email: '', phone: '', nif: '', rc: '', address: '', website: '', notes: '' });
  };

  const handleEdit = (sup: Supplier) => {
    setEditing(sup);
    setForm({ name: sup.name, email: sup.email || '', phone: sup.phone || '', nif: sup.nif || '', rc: sup.rc || '', address: sup.address || '', website: sup.website || '', notes: sup.notes || '' });
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    localDatabase.delete('suppliers', id);
    setSuppliers(localDatabase.getTable('suppliers') as Supplier[]);
    toast({ title: 'Fournisseur supprimé' });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline">Fournisseurs</h1>
          <p className="text-sm text-muted-foreground mt-1">{suppliers.length} fournisseur(s)</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToExcelSimple(suppliers, 'fournisseurs')} className="h-9">
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="h-9"><Plus className="mr-2 h-4 w-4" /> Ajouter</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? 'Modifier' : 'Nouveau'} fournisseur</DialogTitle></DialogHeader>
              <div className="grid gap-3 py-4">
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nom *" />
                <div className="grid grid-cols-2 gap-2">
                  <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="Email" />
                  <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="Téléphone" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input value={form.nif} onChange={e => setForm(f => ({ ...f, nif: e.target.value }))} placeholder="NIF" />
                  <Input value={form.rc} onChange={e => setForm(f => ({ ...f, rc: e.target.value }))} placeholder="RC" />
                </div>
                <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Adresse" />
                <Input value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} placeholder="Site web" />
                <textarea className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[60px]" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Notes..." />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => { setOpen(false); setEditing(null); }}>Annuler</Button>
                <Button onClick={handleSave}>{editing ? 'Modifier' : 'Ajouter'}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9 h-9" placeholder="Rechercher par nom, email, NIF, RC..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Fournisseur</TableHead><TableHead>Contact</TableHead><TableHead>NIF</TableHead><TableHead>RC</TableHead><TableHead className="w-[60px]"></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Aucun fournisseur trouvé</TableCell></TableRow>
              ) : paginatedItems.map(sup => (
                <TableRow key={sup.id} className="group">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center"><Building2 className="h-4 w-4 text-primary" /></div>
                      <div><p className="font-medium text-sm">{sup.name}</p><p className="text-xs text-muted-foreground">{sup.address || '—'}</p></div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs flex items-center gap-1"><Mail className="h-3 w-3" />{sup.email || '—'}</span>
                      <span className="text-xs flex items-center gap-1"><Phone className="h-3 w-3" />{sup.phone || '—'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-mono">{sup.nif || '—'}</TableCell>
                  <TableCell className="text-xs font-mono">{sup.rc || '—'}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(sup)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(sup.id)}><Trash2 className="mr-2 h-4 w-4" /> Supprimer</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination currentPage={page} totalPages={totalPages} totalItems={filtered.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={s => { setPageSize(s); setPage(1); }} />
        </CardContent>
      </Card>
    </div>
  );
}
