'use client';

import { useRef, useMemo } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { cn } from '@/lib/utils';

export interface VirtualColumn<T = any> {
  key: string;
  header: string;
  width?: number;
  align?: 'left' | 'center' | 'right';
  render: (item: T, index: number) => React.ReactNode;
  className?: string;
}

export interface VirtualTableProps<T = any> {
  data: T[];
  columns: VirtualColumn<T>[];
  rowHeight?: number;
  overscan?: number;
  maxHeight?: number;
  onRowClick?: (item: T) => void;
  loading?: boolean;
  emptyMessage?: string;
  className?: string;
  headerClassName?: string;
  rowClassName?: string | ((item: T, index: number) => string);
}

export default function VirtualTable<T>({
  data,
  columns,
  rowHeight = 48,
  overscan = 10,
  maxHeight = 600,
  onRowClick,
  loading,
  emptyMessage = 'Aucune donnée',
  className,
  headerClassName,
  rowClassName,
}: VirtualTableProps<T>) {
  const parentRef = useRef<HTMLDivElement>(null);
  const count = loading ? Math.min(data.length || 20, 20) : data.length;

  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan,
  });

  const items = useMemo(
    () => (loading ? Array.from({ length: count }, (_, i) => ({ id: `skeleton-${i}`, ...data[i] })) : data),
    [data, count, loading]
  );

  if (!loading && data.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={cn('border rounded-lg overflow-hidden', className)}>
      {/* Header */}
      <div className={cn('flex bg-muted/50 border-b border-border text-xs font-semibold uppercase tracking-wider text-muted-foreground', headerClassName)}>
        {columns.map((col) => (
          <div
            key={col.key}
            className={cn('px-4 py-3 truncate', col.className)}
            style={{
              width: col.width || `${100 / columns.length}%`,
              flex: col.width ? 'none' : 1,
              textAlign: col.align || 'left',
            }}
          >
            {col.header}
          </div>
        ))}
      </div>

      {/* Body */}
      <div
        ref={parentRef}
        className="overflow-auto"
        style={{ maxHeight }}
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualizer.getVirtualItems().map((virtualItem) => {
            const item = items[virtualItem.index];
            const key = (item as any)?.id || `row-${virtualItem.index}`;
            const rowClass = typeof rowClassName === 'function' ? rowClassName(item, virtualItem.index) : rowClassName;

            return (
              <div
                key={key}
                className={cn(
                  'flex absolute top-0 left-0 w-full border-b border-border/50 hover:bg-muted/20 transition-colors',
                  onRowClick && 'cursor-pointer',
                  virtualItem.index % 2 === 0 && 'bg-muted/5',
                  loading && 'animate-pulse',
                  rowClass
                )}
                style={{
                  height: `${virtualItem.size}px`,
                  transform: `translateY(${virtualItem.start}px)`,
                }}
                onClick={() => {
                  if (!loading && onRowClick && item) onRowClick(item);
                }}
              >
                {columns.map((col) => (
                  <div
                    key={col.key}
                    className={cn('px-4 truncate flex items-center', col.className)}
                    style={{
                      width: col.width || `${100 / columns.length}%`,
                      flex: col.width ? 'none' : 1,
                      textAlign: col.align || 'left',
                      fontSize: '0.8125rem',
                    }}
                  >
                    {loading ? (
                      <div className="h-3 w-3/4 rounded bg-muted-foreground/20" />
                    ) : (
                      col.render(item, virtualItem.index)
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
