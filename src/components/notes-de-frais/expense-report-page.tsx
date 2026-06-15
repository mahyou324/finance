'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { getExpenseReports, createExpenseReport, EXPENSE_CATEGORIES } from '@/lib/notes-de-frais';
import type { ExpenseReport } from '@/lib/notes-de-frais';
import { Plus, X, Receipt, DollarSign } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';

const statusColors: Record<string, string> = { brouillon: 'bg-gray-500', soumis: 'bg-blue-500', valide: 'bg-green-500', rembourse: 'bg-purple-500', refuse: 'bg-red-500' };

export default function ExpenseReportPage() {
  const { toast } = useToast();
  const [reports, setReports] = useState<ExpenseReport[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ employee_id: '', employee_name: '', title: '', items: [] as { category: string; date: string; description: string; amount: number }[] });

  const load = useCallback(() => {
    setReports(getExpenseReports());
    setEmployees(localDatabase.getTable('employees') as any[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const total = form.items.reduce((a, i) => a + i.amount, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">Notes de frais</h1>
        <Button onClick={() => setShowForm(true)}><Plus className="mr-2 h-4 w-4" />Nouveau rapport</Button>
      </div>

      {showForm && (
        <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouveau rapport de frais <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Employé</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.employee_id} onChange={e => {
                const emp = employees.find(em => em.id === e.target.value);
                setForm(f => ({ ...f, employee_id: e.target.value, employee_name: emp ? `${emp.first_name} ${emp.last_name}` : '' }));
              }}>
                <option value="">Sélectionner...</option>
                {employees.map(em => <option key={em.id} value={em.id}>{em.first_name} {em.last_name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Titre</label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Déplacement Alger..." />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><span className="text-sm font-medium">Lignes de frais</span>
              <Button size="sm" variant="outline" onClick={() => setForm(f => ({ ...f, items: [...f.items, { category: '', date: new Date().toISOString().split('T')[0], description: '', amount: 0 }] }))}>+ Ajouter</Button>
            </div>
            {form.items.map((item, i) => (
              <div key={i} className="flex gap-2 items-center">
                <select className="w-36 rounded-md border border-input bg-background px-3 py-2 text-sm" value={item.category} onChange={e => {
                  const items = [...form.items]; items[i].category = e.target.value; setForm(f => ({ ...f, items }));
                }}>
                  <option value="">Catégorie</option>
                  {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <Input type="date" className="w-36" value={item.date} onChange={e => { const items = [...form.items]; items[i].date = e.target.value; setForm(f => ({ ...f, items })); }} />
                <Input className="flex-1" value={item.description} onChange={e => { const items = [...form.items]; items[i].description = e.target.value; setForm(f => ({ ...f, items })); }} placeholder="Description" />
                <Input type="number" className="w-24" value={item.amount} onChange={e => { const items = [...form.items]; items[i].amount = Number(e.target.value); setForm(f => ({ ...f, items })); }} />
                <Button size="sm" variant="ghost" onClick={() => setForm(f => ({ ...f, items: f.items.filter((_, j) => j !== i) }))}><X className="h-3 w-3" /></Button>
              </div>
            ))}
            <p className="text-sm font-semibold text-right">Total: {total.toLocaleString()} DZD</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button>
            <Button onClick={() => {
              createExpenseReport(form); setShowForm(false); setForm({ employee_id: '', employee_name: '', title: '', items: [] }); load();
              toast({ title: 'Rapport soumis' });
            }}>Soumettre</Button>
          </div>
        </CardContent></Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map(r => (
          <Card key={r.id}><CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-medium">{r.title}</span>
              <Badge className={`${statusColors[r.status]} text-white`}>{r.status}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{r.employee_name} · {r.items.length} lignes</p>
            <p className="text-lg font-bold">{r.total.toLocaleString()} DZD</p>
            <div className="flex gap-2">
              {r.status === 'soumis' && (
                <>
                  <Button size="sm" variant="outline" className="text-green-600" onClick={() => {
                    localDatabase.update('expense_reports', r.id, { status: 'valide', updated_at: new Date().toISOString() } as any); load();
                    toast({ title: 'Frais validés' });
                  }}>Valider</Button>
                  <Button size="sm" variant="outline" className="text-red-600" onClick={() => {
                    localDatabase.update('expense_reports', r.id, { status: 'refuse', updated_at: new Date().toISOString() } as any); load();
                    toast({ title: 'Frais refusés' });
                  }}>Refuser</Button>
                </>
              )}
              {r.status === 'valide' && (
                <Button size="sm" onClick={() => {
                  localDatabase.update('expense_reports', r.id, { status: 'rembourse', paid_at: new Date().toISOString(), updated_at: new Date().toISOString() } as any); load();
                  toast({ title: 'Remboursement effectué' });
                }}><DollarSign className="mr-1 h-3 w-3" />Rembourser</Button>
              )}
            </div>
          </CardContent></Card>
        ))}
      </div>
    </div>
  );
}
