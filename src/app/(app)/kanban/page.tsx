'use client';

import { useState, useEffect } from 'react';
import KanbanView, { type KanbanColumn } from '@/components/kanban/kanban-view';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface Task {
  id: string;
  title: string;
  description: string;
  priority: 'haute' | 'moyenne' | 'basse';
  assignee: string;
  column: string;
}

const columns: KanbanColumn<Task>[] = [
  { id: 'todo', title: 'À faire', color: '#6b7280' },
  { id: 'in_progress', title: 'En cours', color: '#3b82f6' },
  { id: 'review', title: 'En revue', color: '#f59e0b' },
  { id: 'done', title: 'Terminé', color: '#10b981' },
];

const priorityColors: Record<string, string> = {
  haute: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  moyenne: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  basse: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
};

export default function KanbanShell() {
  const [items, setItems] = useState<Task[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('forsa_finance_tasks');
      if (stored) {
        setItems(JSON.parse(stored));
        return;
      }
    } catch {}

    const defaults: Task[] = [
      { id: '1', title: 'Mettre à jour les statuts clients', description: 'Vérifier et corriger les statuts', priority: 'haute', assignee: 'AM', column: 'todo' },
      { id: '2', title: 'Préparer rapport mensuel', description: 'Rassembler les données financières', priority: 'moyenne', assignee: 'SK', column: 'in_progress' },
      { id: '3', title: 'Valider factures fournisseurs', description: 'Signer les factures en attente', priority: 'basse', assignee: 'AL', column: 'done' },
    ];
    setItems(defaults);
  }, []);

  const handleItemMove = (itemId: string, targetColumnId: string, newIndex: number) => {
    setItems(prev => {
      const updated = [...prev];
      const idx = updated.findIndex(i => i.id === itemId);
      if (idx >= 0) {
        updated[idx] = { ...updated[idx], column: targetColumnId };
      }
      return updated;
    });
  };

  const renderCard = (task: Task) => (
    <Card className="shadow-sm border-border/50">
      <CardContent className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <span className="text-sm font-medium leading-snug">{task.title}</span>
          <Badge className={`text-[10px] px-1.5 py-0 font-medium ${priorityColors[task.priority] || ''}`}>
            {task.priority}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">{task.description}</p>
        <div className="flex items-center justify-between pt-1">
          <Avatar className="h-6 w-6">
            <AvatarFallback className="text-[10px] bg-primary/10 text-primary">{task.assignee}</AvatarFallback>
          </Avatar>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold font-headline">Kanban</h1>
      <KanbanView
        columns={columns}
        items={items}
        getColumnId={(item: Task) => item.column}
        onItemMove={handleItemMove}
        renderCard={renderCard}
        emptyMessage="Aucune tâche"
      />
    </div>
  );
}
