'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { getLeaveRequests, createLeaveRequest, getEmployeeLeaveBalance, LEAVE_TYPES } from '@/lib/conges';
import type { LeaveRequest } from '@/lib/conges';
import { Plus, Calendar, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';

const statusColors: Record<string, string> = { brouillon: 'bg-gray-500', soumis: 'bg-blue-500', valide: 'bg-green-500', refuse: 'bg-red-500' };
const typeColors: Record<string, string> = { conge_paye: 'bg-emerald-100 text-emerald-800', conge_maladie: 'bg-red-100 text-red-800', conge_sans_solde: 'bg-gray-100 text-gray-800', conge_maternite: 'bg-pink-100 text-pink-800', autorisation: 'bg-amber-100 text-amber-800' };

export default function CongesPage() {
  const { toast } = useToast();
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [balances, setBalances] = useState<Record<string, any>>({});
  const [selectedEmp, setSelectedEmp] = useState('');
  const [form, setForm] = useState<{ employee_id: string; employee_name: string; type: string; start_date: string; end_date: string; reason: string }>({ employee_id: '', employee_name: '', type: 'conge_paye', start_date: '', end_date: '', reason: '' });

  const load = useCallback(() => {
    setRequests(getLeaveRequests());
    setEmployees(localDatabase.getTable('employees') as any[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (form.employee_id) setBalances(getEmployeeLeaveBalance(form.employee_id));
  }, [form.employee_id]);

  const balancesEntries = useMemo(() => Object.entries(balances), [balances]);

  const employeeOptions = useMemo(
    () => employees.map(em => ({ id: em.id, name: `${em.first_name} ${em.last_name}` })),
    [employees]
  );

  const leaveRequestItems = useMemo(
    () => requests.map(req => ({
      ...req,
      typeLabel: LEAVE_TYPES.find(l => l.value === req.type)?.label ?? req.type,
    })),
    [requests]
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">Congés & Absences</h1>
        <Button onClick={() => setShowForm(true)}><Plus className="mr-2 h-4 w-4" />Nouvelle demande</Button>
      </div>

      {showForm && (
        <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouvelle demande <Button variant="ghost" size="icon" onClick={() => setShowForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Employé</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.employee_id} onChange={e => {
                const emp = employees.find(em => em.id === e.target.value);
                setForm(f => ({ ...f, employee_id: e.target.value, employee_name: emp ? `${emp.first_name} ${emp.last_name}` : '' }));
              }}>
                <option value="">Sélectionner...</option>
                {employeeOptions.map(em => <option key={em.id} value={em.id}>{em.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Type</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                {LEAVE_TYPES.map(lt => <option key={lt.value} value={lt.value}>{lt.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Date début</label>
              <Input type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} />
            </div>
            <div>
              <label className="text-sm font-medium">Date fin</label>
              <Input type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Motif</label>
            <Input value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button>
            <Button onClick={() => {
              createLeaveRequest(form as any); setShowForm(false);
              setForm({ employee_id: '', employee_name: '', type: 'conge_paye', start_date: '', end_date: '', reason: '' });
              load(); toast({ title: 'Demande soumise' });
            }}>Soumettre</Button>
          </div>
        </CardContent></Card>
      )}

      {form.employee_id && balancesEntries.length > 0 && (
        <div className="grid grid-cols-5 gap-3">
          {balancesEntries.map(([type, bal]: [string, any]) => (
            <Card key={type}><CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">{LEAVE_TYPES.find(l => l.value === type)?.label}</p>
              <p className="text-2xl font-bold">{bal.remaining}</p>
              <p className="text-xs text-muted-foreground">/{bal.total} jours</p>
            </CardContent></Card>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {leaveRequestItems.map(req => (
          <Card key={req.id}><CardContent className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`p-2 rounded-full ${typeColors[req.type] || 'bg-gray-100'}`}><Calendar className="h-4 w-4" /></div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{req.employee_name}</span>
                  <Badge className={`${statusColors[req.status]} text-white`}>{req.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{req.typeLabel} · {new Date(req.start_date).toLocaleDateString('fr-FR')} au {new Date(req.end_date).toLocaleDateString('fr-FR')} ({req.days}j)</p>
              </div>
            </div>
            <div className="flex gap-2">
              {req.status === 'soumis' && (
                <>
                  <Button size="sm" variant="outline" className="text-green-600" onClick={() => {
                    localDatabase.update('leave_requests', req.id, { status: 'valide', updated_at: new Date().toISOString() } as any);
                    load(); toast({ title: 'Demande validée' });
                  }}>Valider</Button>
                  <Button size="sm" variant="outline" className="text-red-600" onClick={() => {
                    localDatabase.update('leave_requests', req.id, { status: 'refuse', updated_at: new Date().toISOString() } as any);
                    load(); toast({ title: 'Demande refusée' });
                  }}>Refuser</Button>
                </>
              )}
            </div>
          </CardContent></Card>
        ))}
      </div>
    </div>
  );
}
