'use client';

import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export function Pagination({ currentPage, totalPages, totalItems, pageSize, onPageChange, onPageSizeChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex items-center justify-between px-4 py-2 border-t">
      <span className="text-[10px] text-muted-foreground">{start}–{end} sur {totalItems}</span>
      <div className="flex items-center gap-0.5">
        <Button variant="ghost" size="icon" className="h-6 w-6" disabled={currentPage <= 1} onClick={() => onPageChange(1)}><ChevronsLeft className="h-3 w-3" /></Button>
        <Button variant="ghost" size="icon" className="h-6 w-6" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}><ChevronLeft className="h-3 w-3" /></Button>
        <span className="text-[10px] font-medium px-2">{currentPage}/{totalPages}</span>
        <Button variant="ghost" size="icon" className="h-6 w-6" disabled={currentPage >= totalPages} onClick={() => onPageChange(currentPage + 1)}><ChevronRight className="h-3 w-3" /></Button>
        <Button variant="ghost" size="icon" className="h-6 w-6" disabled={currentPage >= totalPages} onClick={() => onPageChange(totalPages)}><ChevronsRight className="h-3 w-3" /></Button>
      </div>
      {onPageSizeChange && (
        <select value={pageSize} onChange={e => onPageSizeChange(Number(e.target.value))} className="text-[10px] bg-transparent border rounded px-1 h-6">
          <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
        </select>
      )}
    </div>
  );
}
