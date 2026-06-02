'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Landmark, Plus, TrendingUp, TrendingDown, Target, DollarSign, BarChart3, Calendar, Download, CheckCircle, X, Edit3,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { exportToExcelSimple } from '@/lib/export-utils';
import {
  getBudgets, getTrackings, createBudget, updateBudget, updateBudgetLine, addScenario,
  computeTracking, getBudgetsSummary, deleteBudget,
  type Budget, type BudgetLine, type BudgetScenario,
} from '@/lib/budget';

function fm(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }
function pct(v: number) { return `${(v > 0 ? '+' : '')}${v.toFixed(1)}%`; }

const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

export default function BudgetPage() {
  const { toast } = useToast();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [trackings, setTrackings] = useState<any[]>([]);
  const [tab, setTab] = useState('apercu');
  const [createDialog, setCreateDialog] = useState(false);
  const [newYear, setNewYear] = useState(new Date().getFullYear().toString());
  const [newTitle, setNewTitle] = useState('');
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [editingLine, setEditingLine] = useState<{ budgetId: string; scenarioId: string; lineId: string; value: string } | null>(null);

  const load = () => { setBudgets(getBudgets()); setTrackings(getTrackings()); };
  useEffect(() => { load(); window.addEventListener('forsa-db-changed', load); return () => window.removeEventListener('forsa-db-changed', load); }, []);

  const activeBudgets = useMemo(() => budgets.filter(b => b.status === 'actif'), [budgets]);
  const summary = useMemo(() => getBudgetsSummary(), [budgets, trackings]);

  const handleCreate = () => {
    if (!newTitle.trim()) { toast({ variant: 'destructive', title: 'Titre requis' }); return; }
    createBudget(parseInt(newYear) || new Date().getFullYear(), newTitle);
    toast({ title: 'Budget créé' }); setCreateDialog(false); load();
  };

  const handleActivate = (id: string) => {
    updateBudget(id, { status: 'actif' });
    computeTracking(id);
    toast({ title: 'Budget activé', description: 'Le suivi est maintenant actif' }); load();
  };

  const handleClose = (id: string) => {
    updateBudget(id, { status: 'clos' }); toast({ title: 'Budget clôturé' }); load();
  };

  const handleLineUpdate = () => {
    if (!editingLine) return;
    updateBudgetLine(editingLine.budgetId, editingLine.scenarioId, editingLine.lineId, { annualAmount: parseInt(editingLine.value) || 0 });
    setEditingLine(null); load();
  };

  const handleAddScenario = (budgetId: string) => {
    addScenario(budgetId, 'Personnalisé', 'personnalise', 0.9);
    toast({ title: 'Scénario ajouté' }); load();
  };

  const handleRefreshTracking = (budgetId: string) => {
    computeTracking(budgetId); toast({ title: 'Suivi mis à jour' }); load();
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Budget prévisionnel</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">Planification budgétaire et suivi des écarts</p>
        </div>
        <Dialog open={createDialog} onOpenChange={setCreateDialog}>
          <DialogTrigger asChild><Button size="sm" className="h-7 text-[11px] px-2.5"><Plus className="mr-1 h-3 w-3" />Nouveau budget</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Créer un budget</DialogTitle></DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-1.5"><Label>Titre</Label><Input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Budget 2025" /></div>
              <div className="space-y-1.5"><Label>Exercice</Label><Input type="number" value={newYear} onChange={e => setNewYear(e.target.value)} /></div>
              <Button onClick={handleCreate} className="w-full">Créer</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {summary.budgetCount > 0 && (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <div className="kpi-card"><div className="flex items-start justify-between mb-1"><span className="text-[10px] font-semibold text-muted-foreground uppercase">Budgétisé</span><Target className="h-4 w-4 text-primary" /></div><div className="text-lg font-bold">{fm(summary.totalBudgeted)}</div></div>
          <div className="kpi-card"><div className="flex items-start justify-between mb-1"><span className="text-[10px] font-semibold text-muted-foreground uppercase">Réalisé</span><BarChart3 className="h-4 w-4 text-amber-600" /></div><div className="text-lg font-bold">{fm(summary.totalActual)}</div></div>
          <div className="kpi-card"><div className="flex items-start justify-between mb-1"><span className="text-[10px] font-semibold text-muted-foreground uppercase">Écart</span>{summary.totalVariance >= 0 ? <TrendingUp className="h-4 w-4 text-destructive" /> : <TrendingDown className="h-4 w-4 text-emerald-600" />}</div><div className={`text-lg font-bold ${summary.totalVariance > 0 ? 'text-destructive' : 'text-emerald-600'}`}>{fm(summary.totalVariance)}</div></div>
          <div className="kpi-card"><div className="flex items-start justify-between mb-1"><span className="text-[10px] font-semibold text-muted-foreground uppercase">Santé</span><CheckCircle className={`h-4 w-4 ${summary.healthy ? 'text-emerald-600' : 'text-destructive'}`} /></div><div className={`text-lg font-bold ${summary.healthy ? 'text-emerald-600' : 'text-destructive'}`}>{summary.healthy ? 'OK' : 'Surveillance'}</div></div>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-2 max-w-[300px]">
          <TabsTrigger value="apercu" className="text-xs"><Landmark className="mr-1.5 h-3.5 w-3.5" />Budgets</TabsTrigger>
          <TabsTrigger value="suivi" className="text-xs"><BarChart3 className="mr-1.5 h-3.5 w-3.5" />Suivi</TabsTrigger>
        </TabsList>

        <TabsContent value="apercu" className="mt-4 space-y-4">
          {budgets.length === 0 ? (
            <Card><CardContent className="p-12 text-center"><div className="flex flex-col items-center gap-3"><Landmark className="h-12 w-12 text-muted-foreground/20" /><p className="text-sm text-muted-foreground">Aucun budget — créez votre premier budget prévisionnel</p></div></CardContent></Card>
          ) : budgets.map(b => {
            const activeSc = b.scenarios.find(s => s.id === b.activeScenarioId);
            const totalBudgeted = activeSc?.lines.reduce((s, l) => s + l.annualAmount, 0) || 0;
            const totalProduits = activeSc?.lines.filter(l => l.category === 'produit').reduce((s, l) => s + l.annualAmount, 0) || 0;
            const totalCharges = activeSc?.lines.filter(l => l.category === 'charge').reduce((s, l) => s + l.annualAmount, 0) || 0;
            return (
              <Card key={b.id}>
                <CardHeader className="pb-2 px-4 pt-3 flex-row items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm font-semibold">{b.title}</CardTitle>
                    <Badge variant={b.status === 'actif' ? 'default' : b.status === 'brouillon' ? 'secondary' : 'outline'} className="text-[9px] h-4 px-1.5">
                      {b.status === 'actif' ? 'Actif' : b.status === 'brouillon' ? 'Brouillon' : 'Clos'}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">{b.year}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {b.status === 'brouillon' && <Button variant="outline" size="sm" onClick={() => handleActivate(b.id)} className="h-6 text-[10px] px-2">Activer</Button>}
                    {b.status === 'actif' && <Button variant="outline" size="sm" onClick={() => handleClose(b.id)} className="h-6 text-[10px] px-2">Clôturer</Button>}
                    <Button variant="outline" size="sm" onClick={() => handleAddScenario(b.id)} className="h-6 text-[10px] px-2">+ Scénario</Button>
                    <Button variant="ghost" size="sm" onClick={() => { deleteBudget(b.id); toast({ title: 'Budget supprimé' }); load(); }} className="h-6 text-[10px] px-2 text-destructive">Suppr.</Button>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-3">
                  <div className="grid grid-cols-3 gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-muted/20"><p className="text-[10px] text-muted-foreground">Total budgété</p><p className="text-sm font-bold">{fm(totalBudgeted)}</p></div>
                    <div className="p-2 rounded-lg bg-emerald-500/5"><p className="text-[10px] text-muted-foreground">Produits</p><p className="text-sm font-bold text-emerald-600">{fm(totalProduits)}</p></div>
                    <div className="p-2 rounded-lg bg-rose-500/5"><p className="text-[10px] text-muted-foreground">Charges</p><p className="text-sm font-bold text-rose-600">{fm(totalCharges)}</p></div>
                  </div>
                  {b.scenarios.map(sc => (
                    <div key={sc.id} className={`mb-2 p-2 rounded-lg ${sc.id === b.activeScenarioId ? 'bg-primary/5 border border-primary/20' : 'bg-muted/10'}`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-medium">{sc.label}</span>
                          <Badge variant="outline" className="text-[8px] h-3.5 px-1">{sc.type}</Badge>
                          {sc.id === b.activeScenarioId && <Badge className="text-[8px] h-3.5 px-1">Actif</Badge>}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span>Coef: {sc.coefficient}x</span>
                          <span>{sc.lines.length} lignes</span>
                        </div>
                      </div>
                      <div className="space-y-0.5">
                        {sc.lines.map(l => (
                          <div key={l.id} className="flex items-center gap-2 text-[11px] hover:bg-muted/20 rounded px-1 -mx-1 group">
                            <span className="text-[10px] font-mono text-muted-foreground w-10">{l.accountCode}</span>
                            <span className="flex-1 truncate">{l.accountLabel}</span>
                            {editingLine?.lineId === l.id ? (
                              <div className="flex items-center gap-1">
                                <Input type="number" value={editingLine.value} onChange={e => setEditingLine({ ...editingLine, value: e.target.value })} className="h-6 w-28 text-[10px]" />
                                <button onClick={handleLineUpdate} className="h-5 w-5 rounded flex items-center justify-center hover:bg-primary/10 text-primary"><CheckCircle className="h-3 w-3" /></button>
                                <button onClick={() => setEditingLine(null)} className="h-5 w-5 rounded flex items-center justify-center hover:bg-muted"><X className="h-3 w-3" /></button>
                              </div>
                            ) : (
                              <span className="font-semibold w-28 text-right cursor-pointer group-hover:text-primary"
                                onClick={() => { setEditingBudgetId(b.id); setEditingLine({ budgetId: b.id, scenarioId: sc.id, lineId: l.id, value: String(l.annualAmount) }); }}>
                                {fm(l.annualAmount)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="suivi" className="mt-4">
          {activeBudgets.length === 0 ? (
            <Card><CardContent className="p-12 text-center"><p className="text-sm text-muted-foreground">Activez un budget pour voir le suivi</p></CardContent></Card>
          ) : activeBudgets.map(b => {
            const bt = trackings.filter(t => t.budgetId === b.id);
            const byMonth = MONTHS.map((m, i) => ({
              month: m, budgeted: bt.filter(t => t.month === i).reduce((s, t) => s + t.budgetedAmount, 0),
              actual: bt.filter(t => t.month === i).reduce((s, t) => s + t.actualAmount, 0),
            }));
            return (
              <Card key={b.id}>
                <CardHeader className="pb-2 px-4 pt-3 flex-row items-center justify-between">
                  <CardTitle className="text-xs font-semibold">{b.title} — Suivi</CardTitle>
                  <Button variant="outline" size="sm" onClick={() => { handleRefreshTracking(b.id); }} className="h-6 text-[10px] px-2"><BarChart3 className="mr-1 h-3 w-3" />Rafraîchir</Button>
                </CardHeader>
                <CardContent className="px-4 pb-3">
                  <div className="grid grid-cols-6 gap-2 mb-3">
                    {byMonth.map(d => (
                      <div key={d.month} className="text-center p-1.5 rounded-lg bg-muted/20">
                        <p className="text-[10px] text-muted-foreground">{d.month}</p>
                        <p className="text-[11px] font-bold">{fm(d.actual)}</p>
                        <p className={`text-[9px] ${d.actual > d.budgeted ? 'text-destructive' : 'text-emerald-600'}`}>
                          {d.budgeted > 0 ? pct(((d.actual - d.budgeted) / d.budgeted) * 100) : '-'}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-0.5">
                    {bt.filter((t, i, arr) => arr.findIndex(x => x.accountCode === t.accountCode) === i).map(ac => {
                      const lines = bt.filter(t => t.accountCode === ac.accountCode);
                      const totalB = lines.reduce((s, t) => s + t.budgetedAmount, 0);
                      const totalA = lines.reduce((s, t) => s + t.actualAmount, 0);
                      return (
                        <div key={ac.accountCode} className="flex items-center justify-between text-[11px] py-0.5 hover:bg-muted/10 rounded px-1">
                          <span className="text-[10px] font-mono text-muted-foreground w-10">{ac.accountCode}</span>
                          <span className="flex-1">{ac.accountCode === '70' ? 'Ventes' : ac.accountCode.startsWith('64') ? 'Personnel' : 'Charges'}</span>
                          <span className="w-24 text-right text-muted-foreground">{fm(totalB)}</span>
                          <span className="w-24 text-right font-semibold">{fm(totalA)}</span>
                          <span className={`w-16 text-right text-[10px] font-medium ${totalA > totalB ? 'text-destructive' : 'text-emerald-600'}`}>
                            {totalB > 0 ? pct(((totalA - totalB) / totalB) * 100) : '-'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>
    </div>
  );
}
