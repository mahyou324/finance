'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Search, Plus, MoreHorizontal, Download, User, Phone, Mail, Edit, Trash2, MapPin } from 'lucide-react';
import { exportToExcelSimple } from '@/lib/export-utils';
import { localDatabase } from '@/lib/database';
import { useToast } from '@/hooks/use-toast';
import { Pagination } from '@/components/ui/pagination';

interface Client { id: string; name: string; email: string; phone: string; nif: string; rc: string; address: string; website?: string; notes?: string; }

export default function ClientsPage() {
  const { toast } = useToast();
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', nif: '', rc: '', address: '', website: '', notes: '' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    setClients(localDatabase.getTable('clients') as Client[]);
    const handler = () => setClients(localDatabase.getTable('clients') as Client[]);
    window.addEventListener('forsa-db-changed', handler);
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, []);

  const filtered = useMemo(() => {
    if (!search) return clients;
    const s = search.toLowerCase();
    return clients.filter(c => c.name?.toLowerCase().includes(s) || c.email?.toLowerCase().includes(s) || c.nif?.includes(s));
  }, [clients, search]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginatedItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => { setPage(1); }, [search]);

  const handleSave = () => {
    if (!form.name.trim()) { toast({ title: 'Nom requis', variant: 'destructive' }); return; }
    if (editing) {
      localDatabase.update('clients', editing.id, form as any);
      toast({ title: 'Client modifié' });
    } else {
      localDatabase.insert('clients', { id: crypto.randomUUID(), ...form });
      toast({ title: 'Client ajouté' });
    }
    setClients(localDatabase.getTable('clients') as Client[]);
    setOpen(false); setEditing(null);
    setForm({ name: '', email: '', phone: '', nif: '', rc: '', address: '', website: '', notes: '' });
  };

  const handleEdit = (c: Client) => {
    setEditing(c);
    setForm({ name: c.name, email: c.email || '', phone: c.phone || '', nif: c.nif || '', rc: c.rc || '', address: c.address || '', website: c.website || '', notes: c.notes || '' });
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    localDatabase.delete('clients', id);
    setClients(localDatabase.getTable('clients') as Client[]);
    toast({ title: 'Client supprimé' });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline">Clients</h1>
          <p className="text-sm text-muted-foreground mt-1">{clients.length} client(s)</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToExcelSimple(clients, 'clients')} className="h-9">
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="h-9"><Plus className="mr-2 h-4 w-4" /> Ajouter</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? 'Modifier' : 'Nouveau'} client</DialogTitle></DialogHeader>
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
            <Input className="pl-9 h-9" placeholder="Rechercher par nom, email, NIF..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Client</TableHead><TableHead>Contact</TableHead><TableHead>NIF</TableHead><TableHead>Adresse</TableHead><TableHead className="w-[60px]"></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Aucun client trouvé</TableCell></TableRow>
              ) : paginatedItems.map(c => (
                <TableRow key={c.id} className="group">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center"><User className="h-4 w-4 text-primary" /></div>
                      <div><p className="font-medium text-sm">{c.name}</p></div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5 text-xs">
                      <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{c.email || '—'}</span>
                      <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone || '—'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-mono">{c.nif || '—'}</TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate"><MapPin className="h-3 w-3 inline mr-1" />{c.address || '—'}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(c)}><Edit className="mr-2 h-4 w-4" /> Modifier</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(c.id)}><Trash2 className="mr-2 h-4 w-4" /> Supprimer</DropdownMenuItem>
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
