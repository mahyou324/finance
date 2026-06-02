'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, UserPlus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { localDatabase } from '@/lib/database';
import { useToast } from '@/hooks/use-toast';

interface Supplier { id: string; name: string; email: string; phone: string; nif: string; rc: string; address: string; avatarUrl?: string; }

export function SupplierList() {
  const { toast } = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nif, setNif] = useState('');
  const [rc, setRc] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    setSuppliers(localDatabase.getTable('suppliers') as Supplier[]);
    const handler = () => setSuppliers(localDatabase.getTable('suppliers') as Supplier[]);
    window.addEventListener('forsa-db-changed', handler);
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, []);

  const handleAdd = () => {
    if (!name.trim()) { toast({ title: 'Nom requis', variant: 'destructive' }); return; }
    localDatabase.insert('suppliers', { id: crypto.randomUUID(), name, email, phone, nif, rc, address, avatarUrl: null, website: null, notes: '' });
    setSuppliers(localDatabase.getTable('suppliers') as Supplier[]);
    setName(''); setEmail(''); setPhone(''); setNif(''); setRc(''); setAddress('');
    setOpen(false);
    toast({ title: 'Fournisseur ajouté' });
  };

  const handleDelete = (id: string) => {
    localDatabase.delete('suppliers', id);
    setSuppliers(localDatabase.getTable('suppliers') as Supplier[]);
    toast({ title: 'Fournisseur supprimé' });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Liste des Fournisseurs</CardTitle>
          <CardDescription>Affichez et gérez vos fournisseurs</CardDescription>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><UserPlus className="mr-2 h-4 w-4" />Ajouter un fournisseur</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nouveau fournisseur</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2"><Label>Nom</Label><Input value={name} onChange={e => setName(e.target.value)} /></div>
              <div className="space-y-2"><Label>Email</Label><Input type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Téléphone</Label><Input value={phone} onChange={e => setPhone(e.target.value)} /></div>
                <div className="space-y-2"><Label>NIF</Label><Input value={nif} onChange={e => setNif(e.target.value)} /></div>
              </div>
              <div className="space-y-2"><Label>RC</Label><Input value={rc} onChange={e => setRc(e.target.value)} /></div>
              <div className="space-y-2"><Label>Adresse</Label><Input value={address} onChange={e => setAddress(e.target.value)} /></div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
              <Button onClick={handleAdd}>Ajouter</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Téléphone</TableHead>
              <TableHead><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.length === 0 && (
              <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Aucun fournisseur</TableCell></TableRow>
            )}
            {suppliers.map((supplier) => (
              <TableRow key={supplier.id}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={supplier.avatarUrl || ''} alt={supplier.name} />
                      <AvatarFallback>{supplier.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div>
                      {supplier.name}
                      <div className="text-sm text-muted-foreground">{supplier.nif}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{supplier.email}</TableCell>
                <TableCell>{supplier.phone}</TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>Voir détails</DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(supplier.id)}>Supprimer</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
