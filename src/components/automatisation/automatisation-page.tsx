'use client';

import { useState, useEffect, useCallback } from 'react';
import type { EnterpriseContext } from '@/ai/types';
import { buildEnterpriseContext } from '@/ai/config';
import { localDatabase } from '@/lib/database';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Loader2, Zap, Check, X, FileText, TrendingUp, Bell, Truck, RefreshCw, Clock, Settings, Play, AlertTriangle, ShieldCheck, Calendar } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { taskScheduler } from '@/lib/task-scheduler';
import type { ScheduledTask, TaskLog } from '@/lib/task-scheduler';

interface AutoRule {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  category: string;
  enabled: boolean;
  trigger: string;
  lastRun?: string;
  lastResult?: 'success' | 'error';
  status: 'active' | 'inactive';
}

export default function AutomatisationPage() {
  const [context, setContext] = useState<EnterpriseContext | null>(null);
  const [rules, setRules] = useState<AutoRule[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([]);
  const [taskLogs, setTaskLogs] = useState<TaskLog[]>([]);
  const [runningTask, setRunningTask] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    setContext(buildEnterpriseContext());
    loadRules();
    taskScheduler.initialize();
    setScheduledTasks(taskScheduler.getTasks());
    setTaskLogs(taskScheduler.getLogs());
    const stop = taskScheduler.start();
    return stop;
  }, []);

  const addLog = useCallback((msg: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 100));
  }, []);

  const loadRules = () => {
    const saved = localStorage.getItem('forsa_automation_rules');
    const enabled: Record<string, boolean> = saved ? JSON.parse(saved) : {};
    const ctx = buildEnterpriseContext();
    const rules: AutoRule[] = [
      {
        id: 'stock-alerts', title: 'Alerte Stock Bas', category: 'stock',
        description: 'Surveille les stocks et alerte quand un produit passe sous 10 unités',
        icon: <Truck className="h-5 w-5 text-orange-500" />, trigger: 'after_insert:products',
        enabled: enabled['stock-alerts'] ?? true, status: 'active',
      },
      {
        id: 'invoice-tva', title: 'TVA Automatique', category: 'facturation',
        description: 'Calcule la TVA (19%/9%) automatiquement sur chaque facture',
        icon: <FileText className="h-5 w-5 text-blue-500" />, trigger: 'before_insert:invoices',
        enabled: enabled['invoice-tva'] ?? true, status: 'active',
      },
      {
        id: 'payroll-calc', title: 'Calcul Paie (IRG/CNAS)', category: 'rh',
        description: `Calcule IRG, CNAS et CACOBATPH automatiquement pour ${ctx.employeeCount} employés`,
        icon: <FileText className="h-5 w-5 text-blue-500" />, trigger: 'before_insert:payroll',
        enabled: enabled['payroll-calc'] ?? true, status: ctx.employeeCount > 0 ? 'active' : 'inactive',
      },
      {
        id: 'invoice-reminders', title: 'Relance Impayés', category: 'facturation',
        description: `Détecte les ${ctx.unpaidInvoicesCount} factures impayées et notifie`,
        icon: <Bell className="h-5 w-5 text-red-500" />, trigger: 'schedule:daily',
        enabled: enabled['invoice-reminders'] ?? true, status: ctx.unpaidInvoicesCount > 0 ? 'active' : 'inactive',
      },
      {
        id: 'financial-report', title: 'Rapport Financier', category: 'finance',
        description: 'Analyse CA, marges et tendances à chaque mise à jour',
        icon: <TrendingUp className="h-5 w-5 text-green-500" />, trigger: 'after_update:invoices',
        enabled: enabled['financial-report'] ?? true, status: 'active',
      },
      {
        id: 'tax-optimization', title: 'Optimisation Fiscale', category: 'fiscalite',
        description: 'Vérifie la conformité TVA/IRG/CNAS selon la réglementation algérienne',
        icon: <ShieldCheck className="h-5 w-5 text-purple-500" />, trigger: 'manual',
        enabled: enabled['tax-optimization'] ?? false, status: 'inactive',
      },
      {
        id: 'auto-backup', title: 'Sauvegarde Automatique', category: 'systeme',
        description: 'Sauvegarde les données localStorage avant chaque modification importante',
        icon: <RefreshCw className="h-5 w-5 text-cyan-500" />, trigger: 'before_update:*',
        enabled: enabled['auto-backup'] ?? true, status: 'active',
      },
      {
        id: 'stock-reorder', title: 'Réapprovisionnement Stock', category: 'stock',
        description: 'Génère les quantités à commander pour les produits sous seuil',
        icon: <Truck className="h-5 w-5 text-cyan-500" />, trigger: 'after_update:products',
        enabled: enabled['stock-reorder'] ?? false, status: ctx.lowStockCount > 0 ? 'active' : 'inactive',
      },
    ];
    setRules(rules);
  };

  const toggleRule = (id: string, enabled: boolean) => {
    const saved = JSON.parse(localStorage.getItem('forsa_automation_rules') || '{}');
    saved[id] = enabled;
    localStorage.setItem('forsa_automation_rules', JSON.stringify(saved));
    setRules(prev => prev.map(r => r.id === id ? { ...r, enabled } : r));
    addLog(`${enabled ? 'Activé' : 'Désactivé'}: ${rules.find(r => r.id === id)?.title}`);
  };

  const triggerTypeLabel = (trigger: string) => {
    if (trigger.startsWith('before_insert')) return 'À la création';
    if (trigger.startsWith('after_insert')) return 'Après création';
    if (trigger.startsWith('before_update')) return 'Avant modification';
    if (trigger.startsWith('after_update')) return 'Après modification';
    if (trigger.startsWith('schedule')) return 'Planifié';
    return 'Manuel';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-headline tracking-tight flex items-center gap-3">
            <Zap className="h-8 w-8 text-yellow-500" />
            Automatisation Intégrée
          </h1>
          <p className="text-muted-foreground mt-1">Règles actives dans tous les processus : facturation, paie, stock, finance</p>
        </div>
        <Button variant="outline" onClick={() => { loadRules(); setContext(buildEnterpriseContext()); }} className="rounded-xl">
          <RefreshCw className="h-4 w-4 mr-2" /> Actualiser
        </Button>
      </div>

      {context && (
        <Card className="border-primary/20 bg-gradient-to-r from-background via-primary/5 to-background">
          <div className="p-4 flex flex-wrap items-center gap-4 text-sm">
            <Zap className="h-5 w-5 text-primary" />
            <span className="font-medium">Règles actives : <strong>{rules.filter(r => r.enabled).length}/{rules.length}</strong></span>
            <span className="text-muted-foreground">|</span>
            <span>🔄 {triggerTypeLabel('after_insert')} · {triggerTypeLabel('before_insert')} · {triggerTypeLabel('after_update')} · {triggerTypeLabel('schedule')}</span>
          </div>
        </Card>
      )}

      <Tabs defaultValue="rules" className="w-full">
        <TabsList className="w-full justify-start border-b rounded-none bg-transparent h-auto p-0 mb-6">
          <TabsTrigger value="rules" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-6 py-3 font-semibold">
            <Zap className="h-4 w-4 mr-2" /> Règles
          </TabsTrigger>
          <TabsTrigger value="tasks" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-6 py-3 font-semibold">
            <Calendar className="h-4 w-4 mr-2" /> Tâches planifiées
          </TabsTrigger>
          <TabsTrigger value="logs" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-6 py-3 font-semibold">
            <FileText className="h-4 w-4 mr-2" /> Journal
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rules">
          <div className="grid gap-4 md:grid-cols-2">
            {rules.map(rule => (
              <Card key={rule.id} className={`border-l-4 transition-all ${rule.enabled ? 'border-l-primary' : 'border-l-muted'}`}>
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-muted rounded-lg">{rule.icon}</div>
                      <div>
                        <CardTitle className="text-sm font-bold">{rule.title}</CardTitle>
                        <CardDescription className="text-[11px] mt-0.5">{rule.description}</CardDescription>
                      </div>
                    </div>
                    <Switch checked={rule.enabled} onCheckedChange={(e) => toggleRule(rule.id, e)} />
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[9px] font-mono">
                        {triggerTypeLabel(rule.trigger)}
                      </Badge>
                      {rule.status === 'active' ? (
                        <Badge className="text-[9px] bg-green-500/10 text-green-600 border-green-200">
                          <Check className="h-2.5 w-2.5 mr-1" />Actif
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[9px]">
                          <Clock className="h-2.5 w-2.5 mr-1" />Inactif
                        </Badge>
                      )}
                    </div>
                    {rule.lastRun && (
                      <span className="text-[9px] text-muted-foreground">
                        {new Date(rule.lastRun).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="tasks">
          <div className="grid gap-4 md:grid-cols-2">
            {scheduledTasks.map(task => (
              <Card key={task.id} className={`border-l-4 ${task.enabled ? 'border-l-primary' : 'border-l-muted'}`}>
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-sm font-bold">{task.name}</CardTitle>
                      <CardDescription className="text-[11px] mt-0.5">{task.description}</CardDescription>
                    </div>
                    <Switch checked={task.enabled} onCheckedChange={() => { taskScheduler.toggleTask(task.id); setScheduledTasks(taskScheduler.getTasks()); }} />
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[9px]">{task.type}</Badge>
                      <span className="text-[10px] text-muted-foreground font-mono">{task.cron}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {task.lastRun && (
                        <span className="text-[9px] text-muted-foreground">
                          Dernière exécution : {new Date(task.lastRun).toLocaleDateString('fr-FR')}
                        </span>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={runningTask === task.id}
                        onClick={async () => {
                          setRunningTask(task.id);
                          await taskScheduler.runTask(task.id);
                          setScheduledTasks(taskScheduler.getTasks());
                          setTaskLogs(taskScheduler.getLogs());
                          setRunningTask(null);
                        }}
                      >
                        {runningTask === task.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {taskLogs.length > 0 && (
            <Card className="mt-6">
              <CardHeader className="p-4">
                <CardTitle className="text-sm font-bold">Historique d&apos;exécution</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="max-h-48 overflow-y-auto space-y-1">
                  {taskLogs.slice(0, 20).map(log => (
                    <div key={log.id} className="flex items-center gap-2 text-xs font-mono py-1 px-2 rounded hover:bg-muted/50">
                      <span className={log.success ? 'text-green-500' : 'text-destructive'}>
                        {log.success ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                      </span>
                      <span className="text-muted-foreground">{new Date(log.startedAt).toLocaleString('fr-FR')}</span>
                      {log.error && <span className="text-destructive">{log.error}</span>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="logs">
          <Card className="border-primary/10">
            <CardHeader className="p-4 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold">Journal d'Exécution</CardTitle>
                <CardDescription className="text-xs">Historique des actions automatisées</CardDescription>
              </div>
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setLogs([])}>
                Effacer
              </Button>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              {logs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm border border-dashed rounded-xl">
                  <Zap className="h-8 w-8 mx-auto mb-3 opacity-30" />
                  <p>Les règles d'automatisation s'exécutent automatiquement</p>
                  <p className="text-xs mt-1">Effectuez une action (créer facture, ajouter produit, etc.) pour voir les résultats ici</p>
                </div>
              ) : (
                <div className="space-y-1 max-h-96 overflow-y-auto">
                  {logs.map((log, i) => (
                    <div key={i} className={`text-xs font-mono py-1 px-2 rounded hover:bg-muted/50 ${log.includes('✅') ? 'text-green-600' : log.includes('❌') ? 'text-red-600' : ''}`}>
                      {log}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
