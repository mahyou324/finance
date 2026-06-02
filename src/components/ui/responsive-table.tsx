'use client';

import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function ResponsiveTable({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('table-responsive', className)} {...props}>
      <table className="w-full caption-bottom text-sm">
        {children}
      </table>
    </div>
  );
}

export function ResponsiveCardTable({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('table-responsive rounded-lg border', className)} {...props}>
      <table className="w-full caption-bottom text-sm">
        {children}
      </table>
    </div>
  );
}
