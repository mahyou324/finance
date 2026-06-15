'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { getLeads, createLead, updateLead, moveLead, deleteLead, getStages } from '@/lib/crm/engine';
import type { Lead, PipelineStage } from '@/lib/crm/types';
import KanbanView from '@/components/kanban/kanban-view';
import { Plus, Building2, DollarSign, Trash2, X, Phone, Mail, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function CrmPage() {
  const { toast } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editLead, setEditLead] = useState<Lead | null>(null);
  const [form, setForm] = useState({ name: '', company: '', email: '', phone: '', value: 0, source: '', notes: '' });

  const load = useCallback(() => {
    setStages(getStages());
    setLeads(getLeads());
  }, []);

  useEffect(() => { load(); }, [load]);

  const kanbanColumns = useMemo(() => stages.map(s => ({
    id: s.id,
    title: s.name,
    color: s.color,
  })), [stages]);

  const renderLeadCard = useCallback((lead: Lead) => (
    <Card className="cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow"
      onClick={() => handleEdit(lead)}>
      <CardContent className="p-3 space-y-2">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-medium text-sm">{lead.name}</p>
            {lead.company && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Building2 className="h-3 w-3" /> {lead.company}
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={e => { e.stopPropagation(); handleDelete(lead.id); }}>
            <Trash2 className="h-3 w-3 text-destructive" />
          </Button>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-primary">
          <DollarSign className="h-3 w-3" />
          {lead.value.toLocaleString()} DZD
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {lead.email && <Mail className="h-3 w-3" />}
          {lead.phone && <Phone className="h-3 w-3" />}
        </div>
      </CardContent>
    </Card>
  ), []);

  const handleKanbanMove = (itemId: string, targetColumnId: string) => {
    moveLead(itemId, targetColumnId);
    load();
  };

  const handleCreate = () => {
    if (!form.name) { toast({ title: 'Nom requis', variant: 'destructive' }); return; }
    createLead({ ...form, value: Number(form.value) });
    setForm({ name: '', company: '', email: '', phone: '', value: 0, source: '', notes: '' });
    setShowForm(false);
    load();
    toast({ title: 'Lead créé' });
  };

  const handleEdit = (lead: Lead) => {
    setEditLead(lead);
    setForm({ name: lead.name, company: lead.company || '', email: lead.email || '', phone: lead.phone || '', value: lead.value, source: lead.source || '', notes: lead.notes || '' });
    setShowForm(true);
  };

  const handleUpdate = () => {
    if (!editLead || !form.name) return;
    updateLead(editLead.id, { ...form, value: Number(form.value) });
    setEditLead(null);
    setShowForm(false);
    setForm({ name: '', company: '', email: '', phone: '', value: 0, source: '', notes: '' });
    load();
    toast({ title: 'Lead mis à jour' });
  };

  const handleDelete = (id: string) => {
    deleteLead(id);
    load();
    toast({ title: 'Lead supprimé' });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">Pipeline Commercial</h1>
        <Button onClick={() => { setEditLead(null); setForm({ name: '', company: '', email: '', phone: '', value: 0, source: '', notes: '' }); setShowForm(true); }}>
          <Plus className="mr-2 h-4 w-4" />Nouveau Lead
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex gap-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{leads.length} leads</span>
          <span>·</span>
          <span>{leads.reduce((a, b) => a + b.value, 0).toLocaleString()} DZD</span>
        </div>
      </div>

      {showForm && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between text-lg">
              {editLead ? 'Modifier le lead' : 'Nouveau lead'}
              <Button variant="ghost" size="icon" onClick={() => { setShowForm(false); setEditLead(null); }}>
                <X className="h-4 w-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Nom *</label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nom du contact" />
              </div>
              <div>
                <label className="text-sm font-medium">Société</label>
                <Input value={form.company} onChange={e => setForm(f => ({ ...f, company: e.target.value }))} placeholder="Société" />
              </div>
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="Email" type="email" />
              </div>
              <div>
                <label className="text-sm font-medium">Téléphone</label>
                <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="Téléphone" />
              </div>
              <div>
                <label className="text-sm font-medium">Montant estimé (DZD)</label>
                <Input value={form.value} onChange={e => setForm(f => ({ ...f, value: Number(e.target.value) }))} placeholder="0" type="number" />
              </div>
              <div>
                <label className="text-sm font-medium">Source</label>
                <Input value={form.source} onChange={e => setForm(f => ({ ...f, source: e.target.value }))} placeholder="Site web, recommandation..." />
              </div>
            </div>
            <div className="mt-4">
              <label className="text-sm font-medium">Notes</label>
              <textarea className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Notes..." />
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => { setShowForm(false); setEditLead(null); }}>Annuler</Button>
              <Button onClick={editLead ? handleUpdate : handleCreate}>
                {editLead ? 'Mettre à jour' : 'Créer le lead'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <KanbanView
        columns={kanbanColumns}
        items={leads}
        getColumnId={(lead: Lead) => lead.stage}
        onItemMove={handleKanbanMove}
        renderCard={renderLeadCard}
        searchQuery={search}
        onSearchChange={setSearch}
        emptyMessage="Aucun lead dans le pipeline"
      />
    </div>
  );
}
