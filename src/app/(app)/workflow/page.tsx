'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/auth-provider';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Loader2, CheckCircle2, FileText, Columns3, List } from 'lucide-react';
import { getAllRequests, approveRequest, rejectRequest, cancelRequest, type WorkflowRequest } from '@/lib/workflow-engine';
import KanbanView from '@/components/kanban/kanban-view';
import { RequestCard, ApproveRejectButtons, WorkflowDetailDialog } from '@/components/workflow/workflow-card';
import { NewWorkflowDialog } from '@/components/workflow/workflow-dialogs';

const KANBAN_COLUMNS = [
  { id: 'brouillon', title: 'Brouillon', color: '#6b7280' },
  { id: 'en_attente', title: 'En attente', color: '#f59e0b' },
  { id: 'valide_n1', title: 'Validé N1', color: '#3b82f6' },
  { id: 'valide_n2', title: 'Validé N2', color: '#3b82f6' },
  { id: 'valide_n3', title: 'Validé N3', color: '#3b82f6' },
  { id: 'approuve', title: 'Approuvé', color: '#10b981' },
  { id: 'rejete', title: 'Rejeté', color: '#ef4444' },
  { id: 'annule', title: 'Annulé', color: '#6b7280' },
];

export default function WorkflowPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReq, setSelectedReq] = useState<WorkflowRequest | null>(null);
  const [kanbanMode, setKanbanMode] = useState(false);

  const refresh = () => { setRequests(getAllRequests()); setLoading(false); };
  useEffect(() => { refresh(); const h = () => refresh(); window.addEventListener('forsa-workflow-notification', h); window.addEventListener('forsa-db-changed', h); return () => { window.removeEventListener('forsa-workflow-notification', h); window.removeEventListener('forsa-db-changed', h); }; }, []);

  const myRequests = requests.filter(r => r.requesterId === user?.id);
  const pendingApprovals = requests.filter(r => {
    if (r.status !== 'en_attente' || r.requesterId === user?.id) return false;
    const step = r.steps[r.currentLevel - 1];
    return step && (user?.role === step.approverRole || user?.role === 'admin' || user?.role === 'super_admin');
  });
  const allApproved = requests.filter(r => r.status === 'approuve');

  const handleKanbanMove = (itemId: string, targetCol: string) => {
    if (!user) return;
    const req = requests.find(r => r.id === itemId);
    if (!req) return;
    if (targetCol === 'approuve') approveRequest(itemId, user.id, `${user.first_name} ${user.last_name}`);
    else if (targetCol === 'rejete') rejectRequest(itemId, user.id, `${user.first_name} ${user.last_name}`, 'Déplacé via Kanban');
    else if (targetCol === 'annule') cancelRequest(itemId, user.id);
    else { if (!approveRequest(itemId, user.id, `${user.first_name} ${user.last_name}`)) { toast({ variant: 'destructive', title: 'Action non autorisée' }); return; } }
    refresh();
  };

  const renderKanbanCard = (req: WorkflowRequest) => (
    <Card className="cursor-grab active:cursor-grabbing border-primary/10 hover:shadow-md transition-shadow" onClick={() => setSelectedReq(req)}>
      <CardContent className="p-3 space-y-1.5">
        <div className="flex items-center gap-2"><span className="text-xs font-medium truncate">{req.title}</span></div>
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span>{req.amount?.toLocaleString() || '—'} DA</span>
        </div>
        <p className="text-[10px] text-muted-foreground">{req.requesterName} · Étape {req.currentLevel}/{req.maxLevel}</p>
      </CardContent>
    </Card>
  );

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold font-headline tracking-tight">Workflow</h1><p className="text-muted-foreground text-sm">Validation hiérarchique multi-niveaux</p></div>
        {user && <NewWorkflowDialog userId={user.id} userName={`${user.first_name} ${user.last_name}`} onCreated={refresh} />}
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <div className="flex items-center justify-between mb-4">
          <TabsList className="grid grid-cols-3 max-w-[400px]">
            <TabsTrigger value="pending">En attente {pendingApprovals.length > 0 && <Badge className="ml-1 text-[8px] h-4">{pendingApprovals.length}</Badge>}</TabsTrigger>
            <TabsTrigger value="mine">Mes demandes {myRequests.length > 0 && <Badge variant="secondary" className="ml-1 text-[8px] h-4">{myRequests.length}</Badge>}</TabsTrigger>
            <TabsTrigger value="approved">Approuvées</TabsTrigger>
          </TabsList>
          <Button variant="outline" size="sm" onClick={() => setKanbanMode(!kanbanMode)}>
            {kanbanMode ? <List className="mr-2 h-4 w-4" /> : <Columns3 className="mr-2 h-4 w-4" />}{kanbanMode ? 'Liste' : 'Kanban'}
          </Button>
        </div>

        <TabsContent value="pending" className="space-y-2">
          {kanbanMode ? (
            <KanbanView columns={KANBAN_COLUMNS.filter(c => ['en_attente','valide_n1','valide_n2','valide_n3','rejete'].includes(c.id))} items={pendingApprovals} getColumnId={(r: WorkflowRequest) => r.status} onItemMove={handleKanbanMove} renderCard={renderKanbanCard} emptyMessage="Aucune demande en attente" />
          ) : pendingApprovals.length === 0 ? <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-50" />Aucune demande en attente</CardContent></Card> :
            pendingApprovals.map(req => <div key={req.id}><RequestCard req={req} onClick={setSelectedReq} />{user && <div className="px-3 pb-2"><ApproveRejectButtons req={req} user={user} onAction={refresh} /></div>}</div>)
          }
        </TabsContent>

        <TabsContent value="mine" className="space-y-2">
          {kanbanMode ? (
            <KanbanView columns={KANBAN_COLUMNS} items={myRequests} getColumnId={(r: WorkflowRequest) => r.status} onItemMove={handleKanbanMove} renderCard={renderKanbanCard} emptyMessage="Aucune demande" />
          ) : myRequests.length === 0 ? <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />Aucune demande</CardContent></Card> :
            myRequests.map(req => <RequestCard key={req.id} req={req} onClick={setSelectedReq} />)
          }
        </TabsContent>

        <TabsContent value="approved" className="space-y-2">
          {kanbanMode ? (
            <KanbanView columns={KANBAN_COLUMNS.filter(c => c.id === 'approuve')} items={allApproved} getColumnId={(r: WorkflowRequest) => r.status} onItemMove={handleKanbanMove} renderCard={renderKanbanCard} emptyMessage="Aucune demande approuvée" />
          ) : allApproved.length === 0 ? <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-50" />Aucune demande approuvée</CardContent></Card> :
            allApproved.slice(0, 20).map(req => <RequestCard key={req.id} req={req} onClick={setSelectedReq} />)
          }
        </TabsContent>
      </Tabs>

      <WorkflowDetailDialog req={selectedReq} user={user} onClose={() => setSelectedReq(null)} onRefresh={refresh} />
    </div>
  );
}
