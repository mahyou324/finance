'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FileText, ThumbsUp, ThumbsDown, XCircle, CheckCircle2, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { approveRequest, rejectRequest, cancelRequest, getModuleLabel } from '@/lib/workflow-engine';
import type { WorkflowRequest } from '@/lib/workflow-engine';

const STATUS_STYLES: Record<string, string> = {
  brouillon: 'bg-gray-500/15 text-gray-500', en_attente: 'bg-amber-500/15 text-amber-500',
  valide_n1: 'bg-blue-500/15 text-blue-500', valide_n2: 'bg-blue-500/15 text-blue-500',
  valide_n3: 'bg-blue-500/15 text-blue-500', approuve: 'bg-green-500/15 text-green-500',
  rejete: 'bg-red-500/15 text-red-500', annule: 'bg-gray-500/15 text-gray-500',
};

export function RequestCard({ req, onClick }: { req: WorkflowRequest; onClick: (r: WorkflowRequest) => void }) {
  return (
    <Card className="border-primary/10 cursor-pointer hover:bg-muted/20 transition-colors" onClick={() => onClick(req)}>
      <CardContent className="p-3 flex items-center gap-3">
        <div className="p-2 rounded bg-muted/30"><FileText className="h-4 w-4 text-primary" /></div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium">{req.title}</span>
            <Badge variant="outline" className="text-[8px]">{getModuleLabel(req.module)}</Badge>
            <Badge className={`${STATUS_STYLES[req.status]} text-[8px]`}>{req.status}</Badge>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">{req.requesterName} · {new Date(req.createdAt).toLocaleDateString('fr-FR')} · {req.amount?.toLocaleString() || '—'} DA · Étape {req.currentLevel}/{req.maxLevel}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function ApproveRejectButtons({ req, user, onAction }: { req: WorkflowRequest; user: { id: string; role: string; first_name: string; last_name: string }; onAction: () => void }) {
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

export function WorkflowDetailDialog({ req, user, onClose, onRefresh }: { req: WorkflowRequest | null; user: { id: string; role: string; first_name: string; last_name: string } | null; onClose: () => void; onRefresh: () => void }) {
  const { toast } = useToast();
  const [rejectComment, setRejectComment] = useState('');
  if (!req) return null;

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isApprover = (r: WorkflowRequest) => {
    if (!user || r.status !== 'en_attente') return false;
    const step = r.steps[r.currentLevel - 1];
    if (!step) return false;
    return isAdmin || (user.role === step.approverRole && r.requesterId !== user.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-background rounded-lg max-w-lg w-full mx-4 max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">{req.title}<Badge className={STATUS_STYLES[req.status]}>{req.status}</Badge></h2>
            <Button variant="ghost" size="sm" onClick={onClose}>✕</Button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-muted-foreground">Module:</span> {getModuleLabel(req.module)}</div>
            <div><span className="text-muted-foreground">Demandeur:</span> {req.requesterName}</div>
            <div><span className="text-muted-foreground">Montant:</span> {req.amount?.toLocaleString() || '—'} DA</div>
            <div><span className="text-muted-foreground">Date:</span> {new Date(req.createdAt).toLocaleDateString('fr-FR')}</div>
          </div>
          {req.description && <div className="text-xs"><span className="text-muted-foreground">Description:</span><p className="mt-0.5">{req.description}</p></div>}
          <div className="text-xs">
            <span className="text-muted-foreground">Étapes de validation:</span>
            {req.steps.map((s, i) => (
              <div key={i} className={`flex items-center gap-2 p-1.5 mt-1 rounded ${i < req.currentLevel ? 'bg-muted/30' : 'opacity-40'}`}>
                {s.approvedAt ? <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" /> : <Clock className="h-3 w-3 text-amber-500 shrink-0" />}
                <span className="flex-1">{s.label}</span>
                {s.approvedByName && <span className="text-muted-foreground">par {s.approvedByName}</span>}
                {s.comment && <span className="text-muted-foreground">: {s.comment}</span>}
              </div>
            ))}
          </div>
          {isApprover(req) && (
            <div className="space-y-2 pt-2 border-t">
              <Input className="text-xs h-8" placeholder="Commentaire (requis pour rejet)" value={rejectComment} onChange={e => setRejectComment(e.target.value)} />
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => {
                  approveRequest(req.id, user!.id, `${user!.first_name} ${user!.last_name}`);
                  onRefresh(); onClose(); toast({ title: 'Approuvée' });
                }}><ThumbsUp className="h-3 w-3 mr-1" />Approuver</Button>
                <Button size="sm" variant="destructive" className="flex-1" onClick={() => {
                  if (!rejectComment.trim()) { toast({ variant: 'destructive', title: 'Commentaire requis' }); return; }
                  rejectRequest(req.id, user!.id, `${user!.first_name} ${user!.last_name}`, rejectComment);
                  onRefresh(); onClose(); toast({ title: 'Rejetée' });
                }}><ThumbsDown className="h-3 w-3 mr-1" />Rejeter</Button>
              </div>
            </div>
          )}
          {req.requesterId === user?.id && req.status === 'en_attente' && (
            <Button variant="outline" size="sm" className="w-full text-red-500 text-xs" onClick={() => {
              cancelRequest(req.id, user.id); onRefresh(); onClose(); toast({ title: 'Demande annulée' });
            }}><XCircle className="h-3 w-3 mr-1" />Annuler la demande</Button>
          )}
        </div>
      </div>
    </div>
  );
}
