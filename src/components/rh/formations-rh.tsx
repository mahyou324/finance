'use client';

import { useState, useEffect } from 'react';
import {
  getFormations, saveFormation, generePlanFormation, ajouterFormationAuPlan,
  getStatistiquesRH, type Formation, type PlanFormation,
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
import { Plus, GraduationCap, BookOpen, TrendingUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function FormationsRH() {
  const [formations, setFormations] = useState<Formation[]>([]);
  const [stats, setStats] = useState<ReturnType<typeof getStatistiquesRH> | null>(null);
  const [open, setOpen] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [plan, setPlan] = useState<PlanFormation | null>(null);
  const [form, setForm] = useState<Partial<Formation>>({ type: 'interne', statut: 'planifiee', financement: 'employeur' });
  const { toast } = useToast();

  useEffect(() => {
    setFormations(getFormations());
    setStats(getStatistiquesRH());
    setEmployees(localDatabase.getTable(TABLES.EMPLOYEES));
    setPlan(generePlanFormation(new Date().getFullYear()));
  }, []);

  const loadData = () => {
    setFormations(getFormations());
    setPlan(generePlanFormation(new Date().getFullYear()));
  };

  const handleSave = () => {
    if (!form.titre || !form.employeeId) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Titre et employé requis' });
      return;
    }
    const formation: Formation = {
      ...form as any,
      id: `fmt-${Date.now()}`,
      employeeName: employees.find(e => e.id === form.employeeId)?.first_name + ' ' + employees.find(e => e.id === form.employeeId)?.last_name || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const ok = saveFormation(formation);
    if (ok) {
      if (plan) ajouterFormationAuPlan(plan.id, formation.id);
      toast({ title: 'Formation ajoutée' });
      setOpen(false);
      setForm({ type: 'interne', statut: 'planifiee', financement: 'employeur' });
      loadData();
    }
  };

  return (
    <div className="space-y-6">
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="bg-muted/30 p-4 text-center">
            <p className="text-2xl font-bold">{formations.length}</p>
            <p className="text-xs text-muted-foreground">Total formations</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{stats.formationsEnCours}</p>
            <p className="text-xs text-muted-foreground">En cours</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center">
            <p className="text-2xl font-bold text-green-600">{stats.formationsTerminees}</p>
            <p className="text-xs text-muted-foreground">Terminées</p>
          </Card>
          <Card className="bg-muted/30 p-4 text-center">
            <p className="text-2xl font-bold text-orange-600">{stats.budgetFormationTotal.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Budget consommé (DZD)</p>
          </Card>
        </div>
      )}

      {plan && (
        <Card className="border-primary/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              Plan de formation {plan.annee}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="flex gap-4">
                <div><p className="text-xs text-muted-foreground">Budget</p><p className="font-bold">{plan.budget.toLocaleString()} DZD</p></div>
                <div><p className="text-xs text-muted-foreground">Consommé</p><p className="font-bold">{plan.budgetConsomme.toLocaleString()} DZD</p></div>
                <div><p className="text-xs text-muted-foreground">Formations</p><p className="font-bold">{plan.formations.length}</p></div>
                <div><p className="text-xs text-muted-foreground">Statut</p><Badge variant={plan.statut === 'valide' ? 'default' : 'outline'}>{plan.statut}</Badge></div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">Liste des formations</CardTitle>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nouvelle formation</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nouvelle formation</DialogTitle></DialogHeader>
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
                <div className="col-span-2">
                  <Label>Titre de la formation</Label>
                  <Input value={form.titre || ''} onChange={e => setForm({ ...form, titre: e.target.value })} />
                </div>
                <div>
                  <Label>Organisme</Label>
                  <Input value={form.organisme || ''} onChange={e => setForm({ ...form, organisme: e.target.value })} />
                </div>
                <div>
                  <Label>Type</Label>
                  <Select value={form.type} onValueChange={v => setForm({ ...form, type: v as any })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="interne">Interne</SelectItem>
                      <SelectItem value="externe">Externe</SelectItem>
                      <SelectItem value="certification">Certification</SelectItem>
                      <SelectItem value="seminaire">Séminaire</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Statut</Label>
                  <Select value={form.statut} onValueChange={v => setForm({ ...form, statut: v as any })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planifiee">Planifiée</SelectItem>
                      <SelectItem value="en_cours">En cours</SelectItem>
                      <SelectItem value="terminee">Terminée</SelectItem>
                      <SelectItem value="annulee">Annulée</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Date début</Label>
                  <Input type="date" value={form.dateDebut || ''} onChange={e => setForm({ ...form, dateDebut: e.target.value })} />
                </div>
                <div>
                  <Label>Date fin</Label>
                  <Input type="date" value={form.dateFin || ''} onChange={e => setForm({ ...form, dateFin: e.target.value })} />
                </div>
                <div>
                  <Label>Coût (DZD)</Label>
                  <Input type="number" value={form.cout || ''} onChange={e => setForm({ ...form, cout: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Durée (heures)</Label>
                  <Input type="number" value={form.dureeHeures || ''} onChange={e => setForm({ ...form, dureeHeures: Number(e.target.value) })} />
                </div>
              </div>
              <Button onClick={handleSave} className="w-full mt-2">Enregistrer</Button>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Employé</TableHead><TableHead>Formation</TableHead><TableHead>Type</TableHead><TableHead>Statut</TableHead><TableHead>Début</TableHead><TableHead>Coût</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {formations.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="text-sm">{f.employeeName}</TableCell>
                  <TableCell className="text-sm">{f.titre}</TableCell>
                  <TableCell><Badge variant="outline" className="text-xs">{f.type}</Badge></TableCell>
                  <TableCell>
                    <Badge variant={f.statut === 'terminee' ? 'default' : f.statut === 'en_cours' ? 'secondary' : 'outline'} className="text-xs">
                      {f.statut}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">{f.dateDebut ? new Date(f.dateDebut).toLocaleDateString('fr-FR') : '-'}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{f.cout?.toLocaleString()}</TableCell>
                </TableRow>
              ))}
              {formations.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Aucune formation planifiée</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
