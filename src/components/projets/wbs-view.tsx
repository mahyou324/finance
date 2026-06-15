'use client';

import { useMemo, useState } from 'react';
import { buildWBS, computeProjectProgress, type WBSNode } from '@/lib/gantt-wbs';
import { getTasks, createTask, type ProjectTask } from '@/lib/projets';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, ChevronRight, ChevronDown, FileText, Layers } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface WBSViewProps {
  projectId: string;
  onRefresh: () => void;
}

function WBSNodeRow({ node, depth, onAddSubtask }: { node: WBSNode; depth: number; onAddSubtask: (parentId: string) => void }) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children.length > 0;
  const indent = depth * 24;

  const statusColor = {
    'a_faire': 'bg-slate-400',
    'en_cours': 'bg-amber-400',
    'termine': 'bg-emerald-400',
  }[node.task.status] || 'bg-slate-400';

  const priorityLabel = { basse: 'B', moyenne: 'M', haute: 'H', critique: 'C' }[node.task.priority] || 'M';

  return (
    <>
      <div
        className="flex items-center gap-2 py-2 px-3 border-b border-border/50 hover:bg-muted/30 transition-colors"
        style={{ paddingLeft: `${12 + indent}px` }}
      >
        <button
          className="w-4 h-4 flex items-center justify-center text-muted-foreground"
          onClick={() => setExpanded(!expanded)}
        >
          {hasChildren ? (expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />) : null}
        </button>

        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${statusColor}`} />

        <span className="text-sm font-medium flex-1 truncate">{node.task.name}</span>

        <Badge variant="outline" className="text-[10px] font-mono">
          {priorityLabel}
        </Badge>

        {node.task.assigned_to && (
          <span className="text-xs text-muted-foreground truncate max-w-[100px]">
            {node.task.assigned_to?.slice(0, 8)}…
          </span>
        )}

        {node.task.estimated_hours > 0 && (
          <span className="text-xs text-muted-foreground font-mono">{node.task.estimated_hours}h</span>
        )}

        <Badge variant={node.task.status === 'termine' ? 'default' : 'secondary'} className="text-[10px]">
          {node.task.status === 'a_faire' ? 'À faire' : node.task.status === 'en_cours' ? 'En cours' : 'Terminé'}
        </Badge>

        {node.task.progression > 0 && (
          <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${node.task.progression}%` }} />
          </div>
        )}

        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => onAddSubtask(node.task.id)}>
          <Plus className="h-3 w-3" />
        </Button>
      </div>
      {expanded && hasChildren && (
        <div>
          {node.children.map(child => (
            <WBSNodeRow key={child.task.id} node={child} depth={depth + 1} onAddSubtask={onAddSubtask} />
          ))}
        </div>
      )}
    </>
  );
}

export function WBSView({ projectId, onRefresh }: WBSViewProps) {
  const [showAdd, setShowAdd] = useState('');
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskHours, setNewTaskHours] = useState(8);
  const { toast } = useToast();

  const { roots } = useMemo(() => buildWBS(projectId), [projectId]);
  const progress = useMemo(() => computeProjectProgress(projectId), [projectId]);

  const handleAddSubtask = (parentId: string) => {
    setShowAdd(parentId);
    setNewTaskName('');
    setNewTaskHours(8);
  };

  const handleCreateSubtask = () => {
    if (!newTaskName.trim()) return;
    createTask({
      project_id: projectId,
      name: newTaskName.trim(),
      parent_id: showAdd,
      estimated_hours: newTaskHours,
    });
    setShowAdd('');
    setNewTaskName('');
    onRefresh();
    toast({ title: 'Sous-tâche créée' });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Layers className="h-4 w-4" />
            Work Breakdown Structure (WBS)
          </CardTitle>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{progress.completed}/{progress.total}</span>
              tâches
              <div className="w-20 h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${progress.percent}%` }} />
              </div>
              <span className="font-semibold">{progress.percent}%</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {roots.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <FileText className="h-8 w-8 mx-auto mb-2" />
            <p>Aucune tâche — ajoutez une tâche avec parent pour construire la WBS</p>
          </div>
        ) : (
          roots.map(root => (
            <WBSNodeRow key={root.task.id} node={root} depth={0} onAddSubtask={handleAddSubtask} />
          ))
        )}

        {showAdd && (
          <div className="flex items-center gap-2 p-3 border-t border-border/50 bg-muted/20">
            <Input
              placeholder="Nom de la sous-tâche"
              className="h-8 text-sm flex-1"
              value={newTaskName}
              onChange={e => setNewTaskName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreateSubtask()}
            />
            <Input
              type="number"
              placeholder="h"
              className="h-8 w-16 text-sm"
              value={newTaskHours}
              onChange={e => setNewTaskHours(Number(e.target.value))}
            />
            <Button size="sm" className="h-8" onClick={handleCreateSubtask}>Ajouter</Button>
            <Button size="sm" variant="ghost" className="h-8" onClick={() => setShowAdd('')}>Annuler</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
