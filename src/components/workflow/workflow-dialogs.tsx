'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { createWorkflowRequest, getModuleLabel } from '@/lib/workflow-engine';
import type { WorkflowModule } from '@/lib/workflow-engine';
import { Plus, Send } from 'lucide-react';

const MODULES: WorkflowModule[] = ['conges','absence','achat','facture','depense','embauche','prime','avance_salaire','devis'];

export function NewWorkflowDialog({ userId, userName, onCreated }: { userId: string; userName: string; onCreated: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ module: 'conges' as WorkflowModule, title: '', description: '', amount: 0 });

  const handleCreate = () => {
    if (!form.title.trim()) { toast({ variant: 'destructive', title: 'Erreur', description: 'Titre requis' }); return; }
    createWorkflowRequest({ module: form.module, title: form.title, description: form.description, requesterId: userId, requesterName: userName, amount: form.amount || undefined });
    setOpen(false); setForm({ module: 'conges', title: '', description: '', amount: 0 });
    onCreated(); toast({ title: 'Demande créée', description: 'En attente de validation' });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-2" />Nouvelle Demande</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Nouvelle Demande</DialogTitle><DialogDescription>Soumettez une demande de validation</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <div><Label className="text-xs">Module</Label><Select value={form.module} onValueChange={(v: WorkflowModule) => setForm({ ...form, module: v })}><SelectTrigger className="h-9"><SelectValue /></SelectTrigger><SelectContent>{MODULES.map(m => <SelectItem key={m} value={m}>{getModuleLabel(m)}</SelectItem>)}</SelectContent></Select></div>
          <div><Label className="text-xs">Titre</Label><Input className="h-9 text-xs" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
          <div><Label className="text-xs">Description</Label><Textarea className="text-xs" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
          <div><Label className="text-xs">Montant (DA)</Label><Input type="number" className="h-9 text-xs" value={form.amount} onChange={e => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} /></div>
        </div>
        <DialogFooter><Button size="sm" onClick={handleCreate}><Send className="h-3 w-3 mr-1" />Soumettre</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
