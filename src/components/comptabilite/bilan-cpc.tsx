'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { localDatabase } from '@/lib/database';
import { FileSpreadsheet, Lock, Unlock, Plus, X } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';

export function BilanCPC() {
  const { toast } = useToast();
  const [entries, setEntries] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [view, setView] = useState<'bilan' | 'cpc'>('bilan');

  const load = useCallback(() => {
    setEntries(localDatabase.getTable('journal_entries') as any[]);
    setAccounts(localDatabase.getTable('chart_of_accounts') as any[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Actif (classe 2)
  const actifAccounts = accounts.filter((a: any) => a.code?.startsWith('2'));
  const actifTotal = actifAccounts.reduce((sum: number, a: any) => {
    const entrySum = entries.filter((e: any) => e.account_id === a.id).reduce((s: number, e: any) => s + (e.debit || 0) - (e.credit || 0), 0);
    return sum + entrySum;
  }, 0);

  // Passif (classe 4)
  const passifAccounts = accounts.filter((a: any) => a.code?.startsWith('4'));
  const passifTotal = passifAccounts.reduce((sum: number, a: any) => {
    const entrySum = entries.filter((e: any) => e.account_id === a.id).reduce((s: number, e: any) => s + (e.credit || 0) - (e.debit || 0), 0);
    return sum + entrySum;
  }, 0);

  // Produits (classe 7)
  const revenueAccounts = accounts.filter((a: any) => a.code?.startsWith('7'));
  const revenueTotal = revenueAccounts.reduce((sum: number, a: any) => {
    const entrySum = entries.filter((e: any) => e.account_id === a.id).reduce((s: number, e: any) => s + (e.credit || 0) - (e.debit || 0), 0);
    return sum + entrySum;
  }, 0);

  // Charges (classe 6)
  const expenseAccounts = accounts.filter((a: any) => a.code?.startsWith('6'));
  const expenseTotal = expenseAccounts.reduce((sum: number, a: any) => {
    const entrySum = entries.filter((e: any) => e.account_id === a.id).reduce((s: number, e: any) => s + (e.debit || 0) - (e.credit || 0), 0);
    return sum + entrySum;
  }, 0);

  const resultat = revenueTotal - expenseTotal;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button variant={view === 'bilan' ? 'default' : 'outline'} onClick={() => setView('bilan')}>Bilan</Button>
        <Button variant={view === 'cpc' ? 'default' : 'outline'} onClick={() => setView('cpc')}>CPC (Résultat)</Button>
      </div>

      {view === 'bilan' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Actif ({actifAccounts.length} comptes)</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {actifAccounts.slice(0, 20).map((a: any) => {
                const solde = entries.filter((e: any) => e.account_id === a.id).reduce((s: number, e: any) => s + (e.debit || 0) - (e.credit || 0), 0);
                if (Math.abs(solde) < 1) return null;
                return (
                  <div key={a.id} className="flex justify-between text-sm">
                    <span>{a.code} - {a.name}</span>
                    <span className="font-mono">{solde.toLocaleString()} DZD</span>
                  </div>
                );
              })}
              <div className="border-t pt-2 flex justify-between font-bold">
                <span>Total Actif</span>
                <span>{actifTotal.toLocaleString()} DZD</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Passif ({passifAccounts.length} comptes)</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {passifAccounts.slice(0, 20).map((a: any) => {
                const solde = entries.filter((e: any) => e.account_id === a.id).reduce((s: number, e: any) => s + (e.credit || 0) - (e.debit || 0), 0);
                if (Math.abs(solde) < 1) return null;
                return (
                  <div key={a.id} className="flex justify-between text-sm">
                    <span>{a.code} - {a.name}</span>
                    <span className="font-mono">{solde.toLocaleString()} DZD</span>
                  </div>
                );
              })}
              <div className="border-t pt-2">
                <div className="flex justify-between text-sm">
                  <span>Résultat (bénéfice)</span>
                  <span className="font-mono">{Math.max(0, resultat).toLocaleString()} DZD</span>
                </div>
              </div>
              <div className="border-t pt-2 flex justify-between font-bold">
                <span>Total Passif</span>
                <span>{(passifTotal + Math.max(0, resultat)).toLocaleString()} DZD</span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {view === 'cpc' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Produits (Classe 7)</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {revenueAccounts.slice(0, 20).map((a: any) => {
                const solde = entries.filter((e: any) => e.account_id === a.id).reduce((s: number, e: any) => s + (e.credit || 0) - (e.debit || 0), 0);
                if (Math.abs(solde) < 1) return null;
                return (
                  <div key={a.id} className="flex justify-between text-sm">
                    <span>{a.code} - {a.name}</span>
                    <span className="font-mono">{solde.toLocaleString()} DZD</span>
                  </div>
                );
              })}
              <div className="border-t pt-2 flex justify-between font-bold">
                <span>Total Produits</span>
                <span>{revenueTotal.toLocaleString()} DZD</span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Charges (Classe 6)</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {expenseAccounts.slice(0, 20).map((a: any) => {
                const solde = entries.filter((e: any) => e.account_id === a.id).reduce((s: number, e: any) => s + (e.debit || 0) - (e.credit || 0), 0);
                if (Math.abs(solde) < 1) return null;
                return (
                  <div key={a.id} className="flex justify-between text-sm">
                    <span>{a.code} - {a.name}</span>
                    <span className="font-mono">{solde.toLocaleString()} DZD</span>
                  </div>
                );
              })}
              <div className="border-t pt-2 flex justify-between font-bold">
                <span>Total Charges</span>
                <span>{expenseTotal.toLocaleString()} DZD</span>
              </div>
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardContent className="p-6">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-sm text-muted-foreground">Produits</p>
                  <p className="text-xl font-bold text-green-600">{revenueTotal.toLocaleString()} DZD</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Charges</p>
                  <p className="text-xl font-bold text-red-600">{expenseTotal.toLocaleString()} DZD</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Résultat</p>
                  <p className={`text-xl font-bold ${resultat >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {resultat >= 0 ? '+' : ''}{resultat.toLocaleString()} DZD
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export function ExerciceComptable() {
  const { toast } = useToast();
  const [exercices, setExercices] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ start_date: '', end_date: '', name: '' });
  const [closingId, setClosingId] = useState<string | null>(null);

  const load = useCallback(() => {
    setExercices(localDatabase.getTable('journal_entries')?.length ? [{ id: 'ex-1', name: 'Exercice 2024', start_date: '2024-01-01', end_date: '2024-12-31', status: 'ouvert' }] : []);
    const stored = localDatabase.getTable('fiscal_years') as any[];
    if (stored.length > 0) setExercices(stored);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = () => {
    const ex = { ...form, id: `ex-${Date.now()}`, status: 'ouvert', created_at: new Date().toISOString() };
    localDatabase.insert('fiscal_years', ex as any);
    setShowForm(false); setForm({ start_date: '', end_date: '', name: '' }); load();
    toast({ title: 'Exercice créé' });
  };

  return (
    <div className="space-y-4">
      <Button onClick={() => setShowForm(true)}><Plus className="mr-2 h-4 w-4" />Nouvel exercice</Button>
      {showForm && (
        <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouvel exercice <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div><label className="text-sm font-medium">Nom</label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Exercice 2025" /></div>
            <div><label className="text-sm font-medium">Date début</label><Input type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} /></div>
            <div><label className="text-sm font-medium">Date fin</label><Input type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button>
            <Button onClick={handleCreate}>Créer</Button>
          </div>
        </CardContent></Card>
      )}
      <div className="space-y-3">
        {exercices.map((ex: any) => (
          <Card key={ex.id}><CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium">{ex.name}</span>
                <Badge variant={ex.status === 'ouvert' ? 'secondary' : 'default'}>
                  {ex.status === 'ouvert' ? <Unlock className="h-3 w-3 mr-1" /> : <Lock className="h-3 w-3 mr-1" />}
                  {ex.status}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{ex.start_date} au {ex.end_date}</p>
            </div>
            <div className="flex gap-2">
              {ex.status === 'ouvert' && (
                <Button size="sm" variant="outline" onClick={() => setClosingId(ex.id)}>
                  <Lock className="mr-1 h-3 w-3" />Clôturer
                </Button>
              )}
              <AlertDialog open={closingId === ex.id} onOpenChange={(open) => { if (!open) setClosingId(null); }}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Confirmer la clôture</AlertDialogTitle>
                    <AlertDialogDescription>Confirmer la clôture de l'exercice ? Cette action est irréversible.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setClosingId(null)}>Annuler</AlertDialogCancel>
                    <AlertDialogAction onClick={() => { if (closingId) { localDatabase.update('fiscal_years', closingId, { status: 'cloture', updated_at: new Date().toISOString() } as any); load(); toast({ title: 'Exercice clôturé' }); } setClosingId(null); }}>Confirmer</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent></Card>
        ))}
      </div>
    </div>
  );
}
