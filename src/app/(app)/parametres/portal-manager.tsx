'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/auth-provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Globe, Plus, Trash2, Copy, Link, ExternalLink, Loader2 } from 'lucide-react';
import { createPortalAccess, getAllAccess, togglePortalAccess, deletePortalAccess, type PortalAccess, type PortalType } from '@/lib/portal';
import { TAX_CONFIG } from '@/lib/config';

export function PortalManager() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [accessList, setAccessList] = useState<PortalAccess[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ entityId: '', entityName: '', email: '', portalType: 'client' as PortalType, allowedModules: 'invoices,documents' });

  const [clients, setClients] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  const refresh = () => {
    setAccessList(getAllAccess());
    try {
      const c = JSON.parse(localStorage.getItem('forsa_finance_clients') || '[]');
      const s = JSON.parse(localStorage.getItem('forsa_finance_suppliers') || '[]');
      setClients(c); setSuppliers(s);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { refresh(); window.addEventListener('forsa-db-changed', refresh); return () => window.removeEventListener('forsa-db-changed', refresh); }, []);

  const handleCreate = () => {
    if (!createForm.entityId || !createForm.email) { toast({ variant: 'destructive', title: 'Champs requis' }); return; }
    const existing = getAllAccess().find(a => a.email.toLowerCase() === createForm.email.toLowerCase());
    if (existing) { toast({ variant: 'destructive', title: 'Email déjà utilisé', description: existing.entityName }); return; }
    const access = createPortalAccess({
      entityId: createForm.entityId, entityName: createForm.entityName, email: createForm.email,
      portalType: createForm.portalType, allowedModules: createForm.allowedModules.split(',').map(m => m.trim()),
    });
    refresh();
    setShowCreate(false);
    setCreateForm({ entityId: '', entityName: '', email: '', portalType: 'client', allowedModules: 'invoices,documents' });
    toast({ title: 'Accès créé', description: `Code: ${access.accessCode}` });
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: 'Code copié' });
  };

  const getPortalLink = (access: PortalAccess) => {
    return `${window.location.origin}/portal?email=${encodeURIComponent(access.email)}`;
  };

  if (loading) return <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h3 className="text-lg font-headline font-semibold"><Globe className="h-4 w-4 mr-2 inline" />Accès Portail</h3><p className="text-xs text-muted-foreground">Gérez les accès de vos clients et fournisseurs</p></div>
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-3 w-3 mr-1" />Nouvel accès</Button></DialogTrigger>
          <DialogContent><DialogHeader><DialogTitle>Créer un accès Portail</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label className="text-xs">Type</Label><Select value={createForm.portalType} onValueChange={(v: PortalType) => setCreateForm({ ...createForm, portalType: v, entityId: '', entityName: '' })}><SelectTrigger className="h-9"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="client">Client</SelectItem><SelectItem value="supplier">Fournisseur</SelectItem></SelectContent></Select></div>
              <div><Label className="text-xs">Entité</Label><Select value={createForm.entityId} onValueChange={v => {
                const entity = createForm.portalType === 'client' ? clients.find(c => c.id === v) : suppliers.find(s => s.id === v);
                setCreateForm({ ...createForm, entityId: v, entityName: entity?.name || entity?.full_name || entity?.first_name + ' ' + entity?.last_name || v });
              }}><SelectTrigger className="h-9"><SelectValue placeholder="Sélectionner..." /></SelectTrigger><SelectContent>{(createForm.portalType === 'client' ? clients : suppliers).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.name || e.full_name || `${e.first_name} ${e.last_name}`}</SelectItem>)}</SelectContent></Select></div>
              <div><Label className="text-xs">Email du destinataire</Label><Input className="h-9 text-xs" type="email" value={createForm.email} onChange={e => setCreateForm({ ...createForm, email: e.target.value })} /></div>
            </div>
            <DialogFooter><Button size="sm" onClick={handleCreate}><Plus className="h-3 w-3 mr-1" />Créer</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {accessList.length === 0 ? (
        <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><Globe className="h-8 w-8 mx-auto mb-2 opacity-30" />Aucun accès portail créé</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {accessList.map(access => (
            <Card key={access.id} className="border-primary/10">
              <CardContent className="p-3 flex items-center gap-3">
                <div className="p-1.5 rounded bg-muted/30"><Globe className="h-4 w-4 text-primary" /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><span className="text-xs font-medium">{access.entityName}</span><Badge variant="outline" className="text-[8px]">{access.portalType === 'client' ? 'Client' : 'Fournisseur'}</Badge><Badge className={access.isActive ? 'bg-green-500/15 text-green-500 text-[8px]' : 'bg-red-500/15 text-red-500 text-[8px]'}>{access.isActive ? 'Actif' : 'Inactif'}</Badge></div>
                  <p className="text-[9px] text-muted-foreground">{access.email} · Code: <span className="font-mono font-bold">{access.accessCode}</span> · {access.accessCount} accès</p>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyCode(access.accessCode)} title="Copier le code"><Copy className="h-3 w-3" /></Button>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => { navigator.clipboard.writeText(getPortalLink(access)); toast({ title: 'Lien copié' }); }} title="Copier le lien"><Link className="h-3 w-3" /></Button>
                  <Switch checked={access.isActive} onCheckedChange={v => { togglePortalAccess(access.id, v); refresh(); }} />
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-500" onClick={() => { deletePortalAccess(access.id); refresh(); toast({ title: 'Accès supprimé' }); }}><Trash2 className="h-3 w-3" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
