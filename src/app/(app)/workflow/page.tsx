'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/auth-provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Send, CheckCircle2, XCircle, Clock, AlertTriangle, FileText, Plus, Eye, ThumbsUp, ThumbsDown, RotateCcw, Columns3, List } from 'lucide-react';
import { createWorkflowRequest, getAllRequests, approveRequest, rejectRequest, cancelRequest, getModuleLabel, getModuleWorkflow, getPendingCount, type WorkflowRequest, type WorkflowModule } from '@/lib/workflow-engine';
import KanbanView from '@/components/kanban/kanban-view';

const STATUS_STYLES: Record<string, string> = {
  brouillon: 'bg-gray-500/15 text-gray-500', en_attente: 'bg-amber-500/15 text-amber-500',
  valide_n1: 'bg-blue-500/15 text-blue-500', valide_n2: 'bg-blue-500/15 text-blue-500',
  valide_n3: 'bg-blue-500/15 text-blue-500', approuve: 'bg-green-500/15 text-green-500',
  rejete: 'bg-red-500/15 text-red-500', annule: 'bg-gray-500/15 text-gray-500',
};

export default function WorkflowPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [requests, setRequests] = useState<WorkflowRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [selectedReq, setSelectedReq] = useState<WorkflowRequest | null>(null);
  const [rejectComment, setRejectComment] = useState('');
  const [kanbanMode, setKanbanMode] = useState(false);

  const [newForm, setNewForm] = useState({ module: 'conges' as WorkflowModule, title: '', description: '', amount: 0 });

  const refresh = () => { setRequests(getAllRequests()); setLoading(false); };
  useEffect(() => { refresh(); const h = () => refresh(); window.addEventListener('forsa-workflow-notification', h); window.addEventListener('forsa-db-changed', h); return () => { window.removeEventListener('forsa-workflow-notification', h); window.removeEventListener('forsa-db-changed', h); }; }, []);

  const handleCreate = () => {
    if (!newForm.title.trim() || !user) { toast({ variant: 'destructive', title: 'Erreur', description: 'Titre requis' }); return; }
    createWorkflowRequest({
      module: newForm.module, title: newForm.title, description: newForm.description,
      requesterId: user.id, requesterName: `${user.first_name} ${user.last_name}`,
      amount: newForm.amount || undefined,
    });
    setShowNewDialog(false); setNewForm({ module: 'conges', title: '', description: '', amount: 0 });
    refresh(); toast({ title: 'Demande créée', description: 'En attente de validation' });
  };

  const handleApprove = (id: string) => {
    if (!user) return;
    const result = approveRequest(id, user.id, `${user.first_name} ${user.last_name}`);
    if (result) { refresh(); toast({ title: 'Demande approuvée' }); setSelectedReq(null); } else toast({ variant: 'destructive', title: 'Erreur' });
  };

  const handleReject = (id: string) => {
    if (!user || !rejectComment.trim()) { toast({ variant: 'destructive', title: 'Commentaire requis' }); return; }
    rejectRequest(id, user.id, `${user.first_name} ${user.last_name}`, rejectComment);
    refresh(); toast({ title: 'Demande rejetée' }); setSelectedReq(null); setRejectComment('');
  };

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isApprover = (req: WorkflowRequest) => {
    if (!user) return false;
    if (req.status !== 'en_attente') return false;
    const step = req.steps[req.currentLevel - 1];
    if (!step) return false;
    if (isAdmin) return true;
    return user.role === step.approverRole && req.requesterId !== user.id;
  };

  const myRequests = requests.filter(r => r.requesterId === user?.id);
  const pendingApprovals = requests.filter(r => {
    if (r.status !== 'en_attente') return false;
    if (r.requesterId === user?.id) return false;
    const step = r.steps[r.currentLevel - 1];
    if (!step) return false;
    return user?.role === step.approverRole || user?.role === 'admin' || user?.role === 'super_admin';
  });
  const allApproved = requests.filter(r => r.status === 'approuve');

  const workflowColumns = [
    { id: 'brouillon', title: 'Brouillon', color: '#6b7280' },
    { id: 'en_attente', title: 'En attente', color: '#f59e0b' },
    { id: 'valide_n1', title: 'Validé N1', color: '#3b82f6' },
    { id: 'valide_n2', title: 'Validé N2', color: '#3b82f6' },
    { id: 'valide_n3', title: 'Validé N3', color: '#3b82f6' },
    { id: 'approuve', title: 'Approuvé', color: '#10b981' },
    { id: 'rejete', title: 'Rejeté', color: '#ef4444' },
    { id: 'annule', title: 'Annulé', color: '#6b7280' },
  ];

  const renderWorkflowCard = (req: WorkflowRequest) => (
    <Card className="cursor-grab active:cursor-grabbing border-primary/10 hover:shadow-md transition-shadow"
      onClick={() => setSelectedReq(req)}>
      <CardContent className="p-3 space-y-1.5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded bg-muted/30 shrink-0"><FileText className="h-3 w-3 text-primary" /></div>
          <span className="text-xs font-medium truncate">{req.title}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <Badge variant="outline" className="text-[8px]">{getModuleLabel(req.module)}</Badge>
          <span>{req.amount?.toLocaleString() || '—'} DA</span>
        </div>
        <p className="text-[10px] text-muted-foreground">{req.requesterName} · Étape {req.currentLevel}/{req.maxLevel}</p>
      </CardContent>
    </Card>
  );

  const handleWorkflowMove = (itemId: string, targetCol: string) => {
    const req = requests.find(r => r.id === itemId);
    if (!req || !user) return;
    if (targetCol === 'approuve') {
      approveRequest(itemId, user.id, `${user.first_name} ${user.last_name}`);
    } else if (targetCol === 'rejete') {
      rejectRequest(itemId, user.id, `${user.first_name} ${user.last_name}`, 'Déplacé via Kanban');
    } else if (targetCol === 'annule') {
      cancelRequest(itemId, user.id);
    } else {
      // For intermediate statuses, advance if possible via approveRequest logic
      const result = approveRequest(itemId, user.id, `${user.first_name} ${user.last_name}`);
      if (!result) {
        toast({ variant: 'destructive', title: 'Action non autorisée' });
        return;
      }
    }
    refresh();
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold font-headline tracking-tight">Workflow</h1><p className="text-muted-foreground text-sm">Validation hiérarchique multi-niveaux</p></div>
        <Dialog open={showNewDialog} onOpenChange={setShowNewDialog}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-2" />Nouvelle Demande</Button></DialogTrigger>
          <DialogContent><DialogHeader><DialogTitle>Nouvelle Demande</DialogTitle><DialogDescription>Soumettez une demande de validation</DialogDescription></DialogHeader>
            <div className="space-y-3">
              <div><Label className="text-xs">Module</Label><Select value={newForm.module} onValueChange={(v: WorkflowModule) => setNewForm({ ...newForm, module: v })}><SelectTrigger className="h-9"><SelectValue /></SelectTrigger><SelectContent>{['conges','absence','achat','facture','depense','embauche','prime','avance_salaire','devis'].map(m => <SelectItem key={m} value={m}>{getModuleLabel(m as WorkflowModule)}</SelectItem>)}</SelectContent></Select></div>
              <div><Label className="text-xs">Titre</Label><Input className="h-9 text-xs" value={newForm.title} onChange={e => setNewForm({ ...newForm, title: e.target.value })} /></div>
              <div><Label className="text-xs">Description</Label><Textarea className="text-xs" value={newForm.description} onChange={e => setNewForm({ ...newForm, description: e.target.value })} /></div>
              <div><Label className="text-xs">Montant (DA)</Label><Input type="number" className="h-9 text-xs" value={newForm.amount} onChange={e => setNewForm({ ...newForm, amount: parseFloat(e.target.value) || 0 })} /></div>
            </div>
            <DialogFooter><Button size="sm" onClick={handleCreate}><Send className="h-3 w-3 mr-1" />Soumettre</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center justify-between">
        <Tabs defaultValue="pending" className="w-full">
          <div className="flex items-center justify-between mb-4">
            <TabsList className="grid grid-cols-3 max-w-[400px]">
              <TabsTrigger value="pending">En attente {pendingApprovals.length > 0 && <Badge className="ml-1 text-[8px] h-4">{pendingApprovals.length}</Badge>}</TabsTrigger>
              <TabsTrigger value="mine">Mes demandes {myRequests.length > 0 && <Badge variant="secondary" className="ml-1 text-[8px] h-4">{myRequests.length}</Badge>}</TabsTrigger>
              <TabsTrigger value="approved">Approuvées</TabsTrigger>
            </TabsList>
            <Button variant="outline" size="sm" onClick={() => setKanbanMode(!kanbanMode)}>
              {kanbanMode ? <List className="mr-2 h-4 w-4" /> : <Columns3 className="mr-2 h-4 w-4" />}
              {kanbanMode ? 'Liste' : 'Kanban'}
            </Button>
          </div>

          <TabsContent value="pending" className="space-y-2">
            {kanbanMode ? (
              <KanbanView
                columns={workflowColumns.filter(c => ['en_attente','valide_n1','valide_n2','valide_n3','rejete'].includes(c.id))}
                items={pendingApprovals}
                getColumnId={(r: WorkflowRequest) => r.status}
                onItemMove={handleWorkflowMove}
                renderCard={renderWorkflowCard}
                emptyMessage="Aucune demande en attente"
              />
            ) : pendingApprovals.length === 0 ? <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-50" />Aucune demande en attente</CardContent></Card> :
              pendingApprovals.map(req => <div key={req.id}><RequestCard req={req} onClick={setSelectedReq} />{user && <div className="px-3 pb-2"><ApproveRejectButtons req={req} user={user} onAction={refresh} /></div>}</div>)
            }
          </TabsContent>

          <TabsContent value="mine" className="space-y-2">
            {kanbanMode ? (
              <KanbanView
                columns={workflowColumns}
                items={myRequests}
                getColumnId={(r: WorkflowRequest) => r.status}
                onItemMove={handleWorkflowMove}
                renderCard={renderWorkflowCard}
                emptyMessage="Aucune demande"
              />
            ) : myRequests.length === 0 ? <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />Aucune demande</CardContent></Card> :
              myRequests.map(req => <RequestCard key={req.id} req={req} onClick={setSelectedReq} />)
            }
          </TabsContent>

          <TabsContent value="approved" className="space-y-2">
            {kanbanMode ? (
              <KanbanView
                columns={workflowColumns.filter(c => c.id === 'approuve')}
                items={allApproved}
                getColumnId={(r: WorkflowRequest) => r.status}
                onItemMove={handleWorkflowMove}
                renderCard={renderWorkflowCard}
                emptyMessage="Aucune demande approuvée"
              />
            ) : allApproved.length === 0 ? <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-50" />Aucune demande approuvée</CardContent></Card> :
              allApproved.slice(0, 20).map(req => <RequestCard key={req.id} req={req} onClick={setSelectedReq} />)
            }
          </TabsContent>
        </Tabs>
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!selectedReq} onOpenChange={v => { if (!v) setSelectedReq(null); }}>
        {selectedReq && <DialogContent className="max-w-lg"><DialogHeader><DialogTitle className="flex items-center gap-2">{selectedReq.title}<Badge className={STATUS_STYLES[selectedReq.status]}>{selectedReq.status}</Badge></DialogTitle></DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2"><div><span className="text-muted-foreground">Module:</span> {getModuleLabel(selectedReq.module)}</div><div><span className="text-muted-foreground">Demandeur:</span> {selectedReq.requesterName}</div><div><span className="text-muted-foreground">Montant:</span> {selectedReq.amount?.toLocaleString() || '—'} DA</div><div><span className="text-muted-foreground">Date:</span> {new Date(selectedReq.createdAt).toLocaleDateString('fr-FR')}</div></div>
            {selectedReq.description && <div><span className="text-muted-foreground">Description:</span><p className="mt-0.5">{selectedReq.description}</p></div>}
            <div><span className="text-muted-foreground">Étapes de validation:</span>
              {selectedReq.steps.map((s, i) => (
                <div key={i} className={`flex items-center gap-2 p-1.5 mt-1 rounded ${i < selectedReq.currentLevel ? 'bg-muted/30' : 'opacity-40'}`}>
                  {s.approvedAt ? <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" /> : <Clock className="h-3 w-3 text-amber-500 shrink-0" />}
                  <span className="flex-1">{s.label}</span>
                  {s.approvedByName && <span className="text-muted-foreground">par {s.approvedByName}</span>}
                  {s.comment && <span className="text-muted-foreground">: {s.comment}</span>}
                </div>
              ))}
            </div>
            {isApprover(selectedReq) && (
              <div className="space-y-2 pt-2 border-t">
                <Textarea className="text-xs h-16" placeholder="Commentaire (requis pour rejet)" value={rejectComment} onChange={e => setRejectComment(e.target.value)} />
                <div className="flex gap-2">
                  <Button size="sm" className="flex-1" onClick={() => handleApprove(selectedReq.id)}><ThumbsUp className="h-3 w-3 mr-1" />Approuver</Button>
                  <Button size="sm" variant="destructive" className="flex-1" onClick={() => handleReject(selectedReq.id)}><ThumbsDown className="h-3 w-3 mr-1" />Rejeter</Button>
                </div>
              </div>
            )}
            {selectedReq.requesterId === user?.id && selectedReq.status === 'en_attente' && (
              <Button variant="outline" size="sm" className="w-full text-red-500" onClick={() => { cancelRequest(selectedReq.id, user.id); refresh(); setSelectedReq(null); toast({ title: 'Demande annulée' }); }}><XCircle className="h-3 w-3 mr-1" />Annuler la demande</Button>
            )}
          </div>
        </DialogContent>}
      </Dialog>
    </div>
  );
}

function RequestCard({ req, onClick }: { req: WorkflowRequest; onClick: (r: WorkflowRequest) => void }) {
  return (
    <Card className="border-primary/10 cursor-pointer hover:bg-muted/20 transition-colors" onClick={() => onClick(req)}>
      <CardContent className="p-3 flex items-center gap-3">
        <div className="p-2 rounded bg-muted/30"><FileText className="h-4 w-4 text-primary" /></div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2"><span className="text-xs font-medium">{req.title}</span><Badge variant="outline" className="text-[8px]">{getModuleLabel(req.module)}</Badge><Badge className={`${STATUS_STYLES[req.status]} text-[8px]`}>{req.status}</Badge></div>
          <p className="text-[10px] text-muted-foreground mt-0.5">{req.requesterName} · {new Date(req.createdAt).toLocaleDateString('fr-FR')} · {req.amount?.toLocaleString() || '—'} DA · Étape {req.currentLevel}/{req.maxLevel}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function ApproveRejectButtons({ req, user, onAction }: { req: WorkflowRequest; user: { id: string; role: string; first_name: string; last_name: string }; onAction: () => void }) {
  const { toast } = useToast();
  const [comment, setComment] = useState('');
  const isAdmin = user.role === 'admin' || user.role === 'super_admin';
  const step = req.steps[req.currentLevel - 1];
  const canAct = isAdmin || (step && user.role === step.approverRole && req.requesterId !== user.id);
  if (!canAct || req.status !== 'en_attente') return null;
  return (
    <div className="flex items-center gap-2 mt-2" onClick={e => e.stopPropagation()}>
      <Button size="sm" className="h-7 text-xs" onClick={() => {
        const result = approveRequest(req.id, user.id, `${user.first_name} ${user.last_name}`);
        if (result) { onAction(); toast({ title: 'Approuvée' }); } else toast({ variant: 'destructive', title: 'Erreur' });
      }}><ThumbsUp className="h-3 w-3 mr-1" />Approuver</Button>
      <Input className="h-7 text-xs w-36" placeholder="Commentaire..." value={comment} onChange={e => setComment(e.target.value)} />
      <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => {
        if (!comment.trim()) { toast({ variant: 'destructive', title: 'Commentaire requis' }); return; }
        rejectRequest(req.id, user.id, `${user.first_name} ${user.last_name}`, comment);
        onAction(); toast({ title: 'Rejetée' }); setComment('');
      }}><ThumbsDown className="h-3 w-3 mr-1" />Rejeter</Button>
    </div>
  );
}
