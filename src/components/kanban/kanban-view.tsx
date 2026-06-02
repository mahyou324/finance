'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface KanbanColumn<T = any> {
  id: string;
  title: string;
  color: string;
  icon?: React.ReactNode;
  maxItems?: number;
}

export interface KanbanViewProps<T = any> {
  columns: KanbanColumn<T>[];
  items: T[];
  getColumnId: (item: T) => string;
  onItemMove: (itemId: string, targetColumnId: string, newIndex: number) => void;
  renderCard: (item: T) => React.ReactNode;
  loading?: boolean;
  emptyMessage?: string;
  headerExtra?: (column: KanbanColumn<T>, columnItems: T[]) => React.ReactNode;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

function SortableCard({ id, children, disabled }: { id: string; children: React.ReactNode; disabled?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className={cn(isDragging && 'z-10')}>
      {children}
    </div>
  );
}

interface KanbanCardWrapperProps {
  id: string;
  children: React.ReactNode;
  disabled?: boolean;
}

export function KanbanCardWrapper({ id, children, disabled }: KanbanCardWrapperProps) {
  return (
    <SortableCard id={id} disabled={disabled}>
      {children}
    </SortableCard>
  );
}

function ColumnContainer<T>({
  column,
  items,
  renderCard,
  headerExtra,
}: {
  column: KanbanColumn<T>;
  items: T[];
  renderCard: (item: T) => React.ReactNode;
  headerExtra?: (column: KanbanColumn<T>, columnItems: T[]) => React.ReactNode;
}) {
  const { setNodeRef, isOver } = useSortable({
    id: column.id,
    disabled: true,
  });

  const isEmpty = items.length === 0;

  return (
    <div className="flex-shrink-0 w-72 flex flex-col bg-muted/20 rounded-xl border border-border/40" ref={setNodeRef}>
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border/20">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: column.color }} />
          <span className="font-semibold text-xs truncate">{column.title}</span>
          <span className="text-[11px] text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded-full font-medium tabular-nums">
            {items.length}{column.maxItems ? `/${column.maxItems}` : ''}
          </span>
        </div>
        {headerExtra?.(column, items)}
      </div>
      <div
        className={cn(
          'flex flex-col gap-1.5 p-2 overflow-y-auto min-h-[120px] transition-colors rounded-b-xl flex-1',
          isOver && 'bg-primary/5'
        )}
      >
        {items.map((item) => (
          <SortableCard key={(item as any).id} id={(item as any).id}>
            {renderCard(item)}
          </SortableCard>
        ))}
        {isEmpty && (
          <div className="flex items-center justify-center h-20 text-[11px] text-muted-foreground">
            <span className="opacity-50">Aucun élément</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function KanbanView<T>({
  columns,
  items,
  getColumnId,
  onItemMove,
  renderCard,
  loading,
  emptyMessage = 'Aucune donnée',
  headerExtra,
  searchQuery,
  onSearchChange,
}: KanbanViewProps<T>) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const activeItem = useMemo(
    () => (activeId ? items.find((i) => (i as any).id === activeId) : null),
    [activeId, items]
  );

  const columnItemsMap = useMemo(() => {
    const map = new Map<string, T[]>();
    for (const col of columns) {
      map.set(col.id, items.filter((item) => getColumnId(item) === col.id));
    }
    return map;
  }, [columns, items, getColumnId]);

  const columnIds = useMemo(() => columns.map((c) => c.id), [columns]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event;
      if (!over) return;

      const activeColId = getColumnId(items.find((i) => (i as any).id === active.id) as T);
      let overColId: string | null = over.id as string;

      // if over.id is a card, find its column
      const overItemColumn = columns.find((c) => c.id === overColId);
      if (!overItemColumn) {
        const overItem = items.find((i) => (i as any).id === over.id);
        overColId = overItem ? getColumnId(overItem) : null;
      }

      if (activeColId && overColId && activeColId !== overColId) {
        // Move visual position for smooth drag
        const activeIndex = items.findIndex((i) => (i as any).id === active.id);
        if (activeIndex >= 0) {
          const updated = [...items];
          const [moved] = updated.splice(activeIndex, 1);
          const targetColItems = updated.filter((i) => getColumnId(i) === overColId);
          const overIndex = updated.findIndex((i) => (i as any).id === over.id);
          const insertAt = overIndex >= 0 ? overIndex : updated.length;
          updated.splice(insertAt, 0, moved);
          // Visual-only update handled by dnd-kit's sortable
        }
      }
    },
    [items, columns, getColumnId]
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveId(null);
      const { active, over } = event;
      if (!over) return;

      const activeId = active.id as string;
      const overId = over.id as string;

      // Determine target column and index
      const targetCol = columns.find((c) => c.id === overId);
      if (targetCol) {
        // Dropped directly on a column
        const colItems = (columnItemsMap.get(targetCol.id) || []).filter(
          (i) => (i as any).id !== activeId
        );
        onItemMove(activeId, targetCol.id, colItems.length);
        return;
      }

      // Dropped on an item — find its column
      const overItem = items.find((i) => (i as any).id === overId);
      if (overItem) {
        const targetColumnId = getColumnId(overItem);
        const colItems = (columnItemsMap.get(targetColumnId) || []).filter(
          (i) => (i as any).id !== activeId
        );
        const overIndex = colItems.indexOf(overItem);
        onItemMove(activeId, targetColumnId, Math.max(0, overIndex));
      }
    },
    [items, columns, columnItemsMap, getColumnId, onItemMove]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-xs">Chargement...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {onSearchChange && (
        <div className="relative max-w-xs">
          <input
            className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-border/50 bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all"
            placeholder="Rechercher..."
            value={searchQuery || ''}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>
        </div>
      )}

      <div className="flex gap-3 overflow-x-auto pb-3" style={{ scrollbarWidth: 'thin' }}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          {columns.map((column) => (
            <SortableContext
              key={column.id}
              id={column.id}
              items={(columnItemsMap.get(column.id) || []).map((i) => (i as any).id)}
              strategy={verticalListSortingStrategy}
            >
              <ColumnContainer
                column={column}
                items={columnItemsMap.get(column.id) || []}
                renderCard={renderCard}
                headerExtra={headerExtra}
              />
            </SortableContext>
          ))}

          <DragOverlay>
            {activeItem ? (
              <div className="w-72 opacity-90 rotate-3 scale-105">
                {renderCard(activeItem)}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {items.length === 0 && !loading && (
        <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">
          {emptyMessage}
        </div>
      )}
    </div>
  );
}
