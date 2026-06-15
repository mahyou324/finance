'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getProjects, createProject, getTasks, createTask, getTimesheets, addTimesheetEntry } from '@/lib/projets';
import type { Project, ProjectTask, TimesheetEntry } from '@/lib/projets';
import { Plus, X, Briefcase, ListChecks, Clock, Columns3, List,   GanttChartSquare, Layers } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';
import KanbanView from '@/components/kanban/kanban-view';
import { GanttView } from '@/components/projets/gantt-view';
import { WBSView } from '@/components/projets/wbs-view';

export default function ProjetsPage() {
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [timesheets, setTimesheets] = useState<TimesheetEntry[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showTSForm, setShowTSForm] = useState(false);
  const [kanbanMode, setKanbanMode] = useState(false);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [pForm, setPForm] = useState({ name: '', description: '', budget: 0, start_date: '', end_date: '' });
  const [tForm, setTForm] = useState<{ project_id: string; name: string; description: string; assigned_to: string; priority: string; estimated_hours: number; due_date: string }>({ project_id: '', name: '', description: '', assigned_to: '', priority: 'moyenne', estimated_hours: 0, due_date: '' });
  const [tsForm, setTsForm] = useState({ employee_id: '', employee_name: '', project_id: '', date: new Date().toISOString().split('T')[0], hours: 1, description: '', billable: true });

  const load = useCallback(() => {
    setProjects(getProjects());
    setTasks(getTasks(selectedProject || undefined));
    setTimesheets(getTimesheets());
    setEmployees(localDatabase.getTable('employees') as any[]);
  }, [selectedProject]);

  useEffect(() => { load(); }, [load]);

  const projectTasks = selectedProject ? tasks.filter(t => t.project_id === selectedProject) : tasks;
  const projectTimesheets = selectedProject ? timesheets.filter(t => t.project_id === selectedProject) : timesheets;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">Projets</h1>
        <Button onClick={() => setShowProjectForm(true)}><Plus className="mr-2 h-4 w-4" />Nouveau projet</Button>
      </div>

      {showProjectForm && (
        <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouveau projet <Button variant="ghost" size="icon" onClick={() => setShowProjectForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-sm font-medium">Nom</label><Input value={pForm.name} onChange={e => setPForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div><label className="text-sm font-medium">Budget (DZD)</label><Input type="number" value={pForm.budget} onChange={e => setPForm(f => ({ ...f, budget: Number(e.target.value) }))} /></div>
            <div><label className="text-sm font-medium">Début</label><Input type="date" value={pForm.start_date} onChange={e => setPForm(f => ({ ...f, start_date: e.target.value }))} /></div>
            <div><label className="text-sm font-medium">Fin</label><Input type="date" value={pForm.end_date} onChange={e => setPForm(f => ({ ...f, end_date: e.target.value }))} /></div>
          </div>
          <div><label className="text-sm font-medium">Description</label>
            <textarea className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={pForm.description} onChange={e => setPForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowProjectForm(false)}>Annuler</Button>
            <Button onClick={() => { createProject(pForm); setShowProjectForm(false); setPForm({ name: '', description: '', budget: 0, start_date: '', end_date: '' }); load(); toast({ title: 'Projet créé' }); }}>Créer</Button>
          </div>
        </CardContent></Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {projects.map(p => (
          <Card key={p.id} className={`cursor-pointer ${selectedProject === p.id ? 'ring-2 ring-primary' : ''}`} onClick={() => setSelectedProject(p.id === selectedProject ? '' : p.id)}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">{p.name}</span>
                <Badge variant={p.status === 'termine' ? 'default' : 'secondary'}>{p.status}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{p.description || 'Aucune description'}</p>
              <div className="flex items-center gap-4 text-sm">
                <span className="font-semibold">{p.budget.toLocaleString()} DZD</span>
                <span className="text-muted-foreground">{tasks.filter(t => t.project_id === p.id).length} tâches</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedProject && (
        <Tabs defaultValue="tasks">
          <TabsList>
            <TabsTrigger value="tasks"><ListChecks className="mr-2 h-4 w-4" />Tâches</TabsTrigger>
            <TabsTrigger value="gantt"><GanttChartSquare className="mr-2 h-4 w-4" />Gantt</TabsTrigger>
            <TabsTrigger value="wbs"><Layers className="mr-2 h-4 w-4" />WBS</TabsTrigger>
            <TabsTrigger value="timesheet"><Clock className="mr-2 h-4 w-4" />Saisie temps</TabsTrigger>
          </TabsList>

          <TabsContent value="tasks" className="space-y-4">
            <div className="flex items-center justify-between">
              <Button size="sm" onClick={() => setShowTaskForm(true)}><Plus className="mr-2 h-4 w-4" />Nouvelle tâche</Button>
              <Button variant="outline" size="sm" onClick={() => setKanbanMode(!kanbanMode)}>
                {kanbanMode ? <List className="mr-2 h-4 w-4" /> : <Columns3 className="mr-2 h-4 w-4" />}
                {kanbanMode ? 'Liste' : 'Kanban'}
              </Button>
            </div>
            {showTaskForm && (
              <Card><CardHeader><CardTitle className="flex items-center justify-between">Nouvelle tâche <Button variant="ghost" size="icon" onClick={() => setShowTaskForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="text-sm font-medium">Nom</label><Input value={tForm.name} onChange={e => setTForm(f => ({ ...f, name: e.target.value }))} /></div>
                  <div>
                    <label className="text-sm font-medium">Assigné à</label>
                    <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={tForm.assigned_to} onChange={e => setTForm(f => ({ ...f, assigned_to: e.target.value }))}>
                      <option value="">Non assigné</option>
                      {employees.map(em => <option key={em.id} value={em.id}>{em.first_name} {em.last_name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Priorité</label>
                    <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={tForm.priority} onChange={e => setTForm(f => ({ ...f, priority: e.target.value }))}>
                      <option value="basse">Basse</option><option value="moyenne">Moyenne</option><option value="haute">Haute</option><option value="critique">Critique</option>
                    </select>
                  </div>
                  <div><label className="text-sm font-medium">Heures estimées</label><Input type="number" value={tForm.estimated_hours} onChange={e => setTForm(f => ({ ...f, estimated_hours: Number(e.target.value) }))} /></div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowTaskForm(false)}>Annuler</Button>
                  <Button onClick={() => { createTask({ ...tForm as any, project_id: selectedProject }); setShowTaskForm(false); setTForm({ project_id: '', name: '', description: '', assigned_to: '', priority: 'moyenne', estimated_hours: 0, due_date: '' }); load(); toast({ title: 'Tâche créée' }); }}>Créer</Button>
                </div>
              </CardContent></Card>
            )}

            {kanbanMode ? (
              <KanbanView
                columns={[
                  { id: 'a_faire', title: 'À faire', color: '#6366f1' },
                  { id: 'en_cours', title: 'En cours', color: '#f59e0b' },
                  { id: 'termine', title: 'Terminé', color: '#10b981' },
                ]}
                items={projectTasks}
                getColumnId={(task: any) => task.status || 'a_faire'}
                onItemMove={(itemId, targetCol) => {
                  localDatabase.update('project_tasks', itemId, { status: targetCol, updated_at: new Date().toISOString() } as any);
                  load();
                }}
                renderCard={(task: any) => (
                  <Card className="cursor-grab active:cursor-grabbing">
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-sm">{task.name}</span>
                        <Badge variant={task.priority === 'critique' ? 'destructive' : task.priority === 'haute' ? 'default' : 'secondary'} className="text-[8px]">{task.priority}</Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{task.estimated_hours}h</span>
                        {task.assigned_to && employees.find((e: any) => e.id === task.assigned_to) && (
                          <span>· {(employees.find((e: any) => e.id === task.assigned_to) as any)?.first_name}</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              />
            ) : (
              <div className="space-y-2">
                {projectTasks.map(task => (
                  <Card key={task.id}><CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge variant={task.status === 'termine' ? 'default' : task.status === 'en_cours' ? 'secondary' : 'outline'}>{task.status}</Badge>
                      <div>
                        <span className="font-medium">{task.name}</span>
                        <span className="text-xs text-muted-foreground ml-2">{task.estimated_hours}h</span>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => {
                        localDatabase.update('project_tasks', task.id, { status: 'en_cours', updated_at: new Date().toISOString() } as any); load();
                      }}>Démarrer</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => {
                        localDatabase.update('project_tasks', task.id, { status: 'termine', updated_at: new Date().toISOString() } as any); load();
                      }}>Terminer</Button>
                    </div>
                  </CardContent></Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="gantt">
            <GanttView projectId={selectedProject} />
          </TabsContent>

          <TabsContent value="wbs">
            <WBSView projectId={selectedProject} onRefresh={load} />
          </TabsContent>

          <TabsContent value="timesheet" className="space-y-4">
            <Button size="sm" onClick={() => setShowTSForm(true)}><Plus className="mr-2 h-4 w-4" />Saisir du temps</Button>
            {showTSForm && (
              <Card><CardHeader><CardTitle className="flex items-center justify-between">Saisie de temps <Button variant="ghost" size="icon" onClick={() => setShowTSForm(false)}><X className="h-4 w-4" /></Button></CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium">Employé</label>
                    <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={tsForm.employee_id} onChange={e => {
                      const emp = employees.find(em => em.id === e.target.value);
                      setTsForm(f => ({ ...f, employee_id: e.target.value, employee_name: emp ? `${emp.first_name} ${emp.last_name}` : '' }));
                    }}>
                      <option value="">Sélectionner...</option>
                      {employees.map(em => <option key={em.id} value={em.id}>{em.first_name} {em.last_name}</option>)}
                    </select>
                  </div>
                  <div><label className="text-sm font-medium">Date</label><Input type="date" value={tsForm.date} onChange={e => setTsForm(f => ({ ...f, date: e.target.value }))} /></div>
                  <div><label className="text-sm font-medium">Heures</label><Input type="number" value={tsForm.hours} onChange={e => setTsForm(f => ({ ...f, hours: Number(e.target.value) }))} /></div>
                  <div className="flex items-center gap-2 pt-6">
                    <input type="checkbox" id="billable" checked={tsForm.billable} onChange={e => setTsForm(f => ({ ...f, billable: e.target.checked }))} />
                    <label htmlFor="billable" className="text-sm">Facturable</label>
                  </div>
                </div>
                <div><label className="text-sm font-medium">Description</label><Input value={tsForm.description} onChange={e => setTsForm(f => ({ ...f, description: e.target.value }))} /></div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowTSForm(false)}>Annuler</Button>
                  <Button onClick={() => { addTimesheetEntry({ ...tsForm, project_id: selectedProject }); setShowTSForm(false); setTsForm({ employee_id: '', employee_name: '', project_id: '', date: new Date().toISOString().split('T')[0], hours: 1, description: '', billable: true }); load(); toast({ title: 'Temps saisi' }); }}>Enregistrer</Button>
                </div>
              </CardContent></Card>
            )}
            <div className="space-y-2">
              {projectTimesheets.map(ts => (
                <Card key={ts.id}><CardContent className="p-3 flex items-center justify-between">
                  <div>
                    <span className="font-medium">{ts.employee_name}</span>
                    <span className="text-sm text-muted-foreground ml-2">{ts.description}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">{ts.hours}h</span>
                    {ts.billable && <Badge variant="outline" className="text-xs">Facturable</Badge>}
                  </div>
                </CardContent></Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
