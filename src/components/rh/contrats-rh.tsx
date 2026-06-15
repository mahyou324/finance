'use client';

import { useState, useEffect } from 'react';
import {
  getContrats, saveContrat, getStatistiquesRH,
  getContratsExpirant, getContratsExpires,
  type ContratTravail, type TypeContrat, type StatutContrat,
} from '@/lib/contrats-rh';
import { localDatabase } from '@/lib/database';
import { TABLES } from '@/lib/config';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, FileText, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const TYPE_CONTRAT_LABELS: Record<TypeContrat, string> = {
  CDI: 'CDI', CDD: 'CDD', CTTA: 'CTTA', stage: 'Stage', apprentissage: 'Apprentissage', interim: 'Intérim',
};

const STATUT_LABELS: Record<StatutContrat, string> = {
  actif: 'Actif', termine: 'Terminé', resilie: 'Résilié', renouvele: 'Renouvelé',
};

export function ContratsRH() {
  const [contrats, setContrats] = useState<ContratTravail[]>([]);
  const [stats, setStats] = useState<ReturnType<typeof getStatistiquesRH> | null>(null);
  const [open, setOpen] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [editId, setEditId] = useState<string | null>(null);

  const [form, setForm] = useState<Partial<ContratTravail>>({
    type: 'CDI', statut: 'actif', periodicite: 'mensuel', renouvelable: false, nbRenouvellements: 0, maxRenouvellements: 3,
  });
  const { toast } = useToast();

  useEffect(() => {
    setContrats(getContrats());
    setStats(getStatistiquesRH());
    setEmployees(localDatabase.getTable(TABLES.EMPLOYEES));
  }, []);

  const loadData = () => {
    setContrats(getContrats());
    setStats(getStatistiquesRH());
  };

  const handleSave = () => {
    if (!form.employeeId || !form.dateDebut) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Employé et date de début requis' });
      return;
    }
    const contrat: ContratTravail = {
      ...form as any,
      id: editId || `ctr-${Date.now()}`,
      employeeName: employees.find(e => e.id === form.employeeId)?.first_name + ' ' + employees.find(e => e.id === form.employeeId)?.last_name || '',
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };
    const ok = saveContrat(contrat);
    if (ok) {
      toast({ title: editId ? 'Contrat mis à jour' : 'Contrat créé' });
      setOpen(false);
      setEditId(null);
      setForm({ type: 'CDI', statut: 'actif', periodicite: 'mensuel', renouvelable: false, nbRenouvellements: 0, maxRenouvellements: 3 });
      loadData();
    }
  };

  const contratsExpirant = getContratsExpirant(30);
  const contratsExpires = getContratsExpires();

  return (
    <div className="space-y-6">
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Card className="bg-muted/30 p-4 text-center">
            <p className="text-2xl font-bold">{stats.contratsActifs}</p>
            <p className="text-xs text-muted-foreground">Contrats actifs</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{stats.contratsCDI}</p>
            <p className="text-xs text-muted-foreground">CDI</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center">
            <p className="text-2xl font-bold text-orange-600">{stats.contratsCDD}</p>
            <p className="text-xs text-muted-foreground">CDD</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center border-l-4 border-amber-500">
            <p className="text-2xl font-bold text-amber-600">{contratsExpirant.length}</p>
            <p className="text-xs text-muted-foreground">Expirent bientôt</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center border-l-4 border-destructive">
            <p className="text-2xl font-bold text-destructive">{contratsExpires.length}</p>
            <p className="text-xs text-muted-foreground">Expirés</p>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">Liste des contrats</CardTitle>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nouveau contrat</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>{editId ? 'Modifier' : 'Nouveau'} contrat</DialogTitle></DialogHeader>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label>Employé</Label>
                  <Select value={form.employeeId} onValueChange={v => setForm({ ...form, employeeId: v })}>
                    <SelectTrigger><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
                    <SelectContent>
                      {employees.map((e: any) => (
                        <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Type</Label>
                  <Select value={form.type} onValueChange={v => setForm({ ...form, type: v as TypeContrat })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(TYPE_CONTRAT_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Statut</Label>
                  <Select value={form.statut} onValueChange={v => setForm({ ...form, statut: v as StatutContrat })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(STATUT_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Date début</Label>
                  <Input type="date" value={form.dateDebut || ''} onChange={e => setForm({ ...form, dateDebut: e.target.value })} />
                </div>
                <div>
                  <Label>Date fin{form.type === 'CDI' ? ' (optionnelle)' : ''}</Label>
                  <Input type="date" value={form.dateFin || ''} onChange={e => setForm({ ...form, dateFin: e.target.value })} />
                </div>
                <div>
                  <Label>Salaire de base</Label>
                  <Input type="number" value={form.salaireBase || ''} onChange={e => setForm({ ...form, salaireBase: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Poste</Label>
                  <Input value={form.poste || ''} onChange={e => setForm({ ...form, poste: e.target.value })} />
                </div>
              </div>
              <Button onClick={handleSave} className="w-full mt-2">Enregistrer</Button>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Employé</TableHead><TableHead>Type</TableHead><TableHead>Statut</TableHead><TableHead>Début</TableHead><TableHead>Fin</TableHead><TableHead>Salaire</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {contrats.map((c) => (
                <TableRow key={c.id} className={c.statut === 'termine' || c.statut === 'resilie' ? 'text-muted-foreground' : ''}>
                  <TableCell className="text-sm">{c.employeeName}</TableCell>
                  <TableCell><Badge variant="outline">{TYPE_CONTRAT_LABELS[c.type]}</Badge></TableCell>
                  <TableCell><Badge variant={c.statut === 'actif' ? 'default' : 'secondary'}>{STATUT_LABELS[c.statut]}</Badge></TableCell>
                  <TableCell className="text-xs">{new Date(c.dateDebut).toLocaleDateString('fr-FR')}</TableCell>
                  <TableCell className="text-xs">{c.dateFin ? new Date(c.dateFin).toLocaleDateString('fr-FR') : '-'}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{c.salaireBase?.toLocaleString()}</TableCell>
                </TableRow>
              ))}
              {contrats.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Aucun contrat. Créez-en un.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
