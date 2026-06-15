'use client';

import { useMemo, useState } from 'react';
import { buildGantt, type GanttViewport } from '@/lib/gantt-wbs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';

const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

interface GanttViewProps {
  projectId: string;
  projectName?: string;
}

export function GanttView({ projectId }: GanttViewProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState(0);

  const viewport = useMemo(() => buildGantt(projectId), [projectId]);

  const dayWidth = 28 * zoom;
  const headerHeight = 36;
  const rowHeight = 34;
  const sidebarWidth = 280;

  const days = useMemo(() => {
    const d: Date[] = [];
    const start = new Date(viewport.startDate);
    for (let i = 0; i <= viewport.totalDays; i++) {
      const date = new Date(start);
      date.setDate(date.getDate() + i);
      d.push(date);
    }
    return d;
  }, [viewport]);

  const visibleDays = Math.min(days.length - offset, Math.floor((window.innerWidth - sidebarWidth - 48) / dayWidth));
  const visibleDaysClamped = Math.max(1, visibleDays);

  const handleZoomIn = () => setZoom(z => Math.min(4, z + 0.25));
  const handleZoomOut = () => setZoom(z => Math.max(0.5, z - 0.25));
  const handleScrollLeft = () => setOffset(o => Math.max(0, o - 14));
  const handleScrollRight = () => setOffset(o => Math.min(days.length - visibleDaysClamped, o + 14));

  if (viewport.tasks.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertTriangle className="h-8 w-8 mx-auto mb-2" />
          <p>Aucune tâche avec dates — ajoutez des dates de début/fin aux tâches pour voir le Gantt</p>
        </CardContent>
      </Card>
    );
  }

  const minDate = viewport.startDate.getTime();

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">Diagramme de Gantt</CardTitle>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleZoomOut}><ZoomOut className="h-3 w-3" /></Button>
            <span className="text-xs text-muted-foreground w-8 text-center">{Math.round(zoom * 100)}%</span>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleZoomIn}><ZoomIn className="h-3 w-3" /></Button>
            <div className="w-px h-4 bg-border mx-1" />
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleScrollLeft}><ChevronLeft className="h-3 w-3" /></Button>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleScrollRight}><ChevronRight className="h-3 w-3" /></Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 overflow-hidden">
        <div className="flex" style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace', fontSize: '11px' }}>
          <div style={{ minWidth: sidebarWidth, borderRight: '1px solid var(--border)' }}>
            <div style={{ height: headerHeight, borderBottom: '1px solid var(--border)', padding: '8px', fontWeight: 600 }}>
              Tâche
            </div>
            {viewport.tasks.map((task, i) => (
              <div
                key={task.id}
                style={{
                  height: rowHeight,
                  paddingLeft: `${12 + task.level * 16}px`,
                  paddingRight: '8px',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: i % 2 === 0 ? 'var(--muted)' : 'transparent',
                }}
              >
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {task.name}
                </span>
                {task.progression > 0 && (
                  <span style={{ color: 'var(--muted-foreground)', fontSize: '10px' }}>
                    {task.progression}%
                  </span>
                )}
              </div>
            ))}
          </div>

          <div style={{ overflowX: 'hidden', flex: 1 }}>
            <div style={{ display: 'flex', height: headerHeight, borderBottom: '1px solid var(--border)' }}>
              {days.slice(offset, offset + visibleDaysClamped).map((date, i) => (
                <div
                  key={i}
                  style={{
                    width: dayWidth,
                    minWidth: dayWidth,
                    borderRight: '1px solid var(--border)',
                    textAlign: 'center',
                    fontSize: '10px',
                    paddingTop: '4px',
                    color: date.getDay() === 0 || date.getDay() === 6 ? 'var(--destructive)' : 'var(--muted-foreground)',
                    background: date.getDay() === 0 || date.getDay() === 6 ? 'rgba(239,68,68,0.05)' : 'transparent',
                  }}
                >
                  <div>{date.getDate()}</div>
                  <div style={{ fontSize: '8px', marginTop: '-2px' }}>
                    {date.toLocaleDateString('fr-FR', { month: 'short' }).slice(0, 3)}
                  </div>
                </div>
              ))}
            </div>

            {viewport.tasks.map((task, i) => {
              const startOffset = Math.max(0, task.startMs - minDate) / (24 * 60 * 60 * 1000) - offset;
              const barWidth = task.durationDays;
              const visibleStart = Math.max(0, startOffset);
              const visibleWidth = Math.min(barWidth, visibleDaysClamped - visibleStart);

              return (
                <div
                  key={task.id}
                  style={{
                    height: rowHeight,
                    position: 'relative',
                    borderBottom: '1px solid var(--border)',
                    background: i % 2 === 0 ? 'var(--muted)' : 'transparent',
                  }}
                >
                  {visibleWidth > 0 && (
                    <div
                      title={`${task.name}: ${task.durationDays}j (${new Date(task.startMs).toLocaleDateString('fr-FR')} — ${new Date(task.endMs).toLocaleDateString('fr-FR')})`}
                      style={{
                        position: 'absolute',
                        left: `${visibleStart * dayWidth}px`,
                        top: '6px',
                        width: `${visibleWidth * dayWidth}px`,
                        height: '20px',
                        borderRadius: '4px',
                        background: COLORS[task.level % COLORS.length],
                        opacity: task.status === 'termine' ? 0.5 : task.status === 'en_cours' ? 1 : 0.7,
                        display: 'flex',
                        alignItems: 'center',
                        paddingLeft: '6px',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        transition: 'opacity 0.2s',
                      }}
                    >
                      <span style={{ color: '#fff', fontSize: '10px', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                        {visibleWidth * dayWidth > 40 ? task.name : ''}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
