'use client';

import { memo } from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

const KPI_COLORS = {
  blue: 'from-blue-500/10 to-blue-500/5 text-blue-600', emerald: 'from-emerald-500/10 to-emerald-500/5 text-emerald-600',
  rose: 'from-rose-500/10 to-rose-500/5 text-rose-600', amber: 'from-amber-500/10 to-amber-500/5 text-amber-600',
  purple: 'from-purple-500/10 to-purple-500/5 text-purple-600', cyan: 'from-cyan-500/10 to-cyan-500/5 text-cyan-600',
  orange: 'from-orange-500/10 to-orange-500/5 text-orange-600',
};

export interface KpiCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  trend?: number;
  subtitle?: string;
  color?: keyof typeof KPI_COLORS;
  negative?: boolean;
}

function pct(v: number) { return `${v.toFixed(1)}%`; }

export const KpiCard = memo(function KpiCard({ title, value, icon, trend, subtitle, color = 'blue', negative = false }: KpiCardProps) {
  return (
    <div className={`kpi-card ${negative ? 'ring-2 ring-destructive/60' : ''}`}>
      <div className="flex items-start justify-between mb-1.5">
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{title}</span>
        <div className={`kpi-icon bg-gradient-to-br ${KPI_COLORS[color]}`}>{icon}</div>
      </div>
      <div className={`text-xl font-bold tracking-tight ${negative ? 'text-destructive' : ''}`}>{value}</div>
      <div className="flex items-center gap-2 mt-1">
        {trend !== undefined && (
          <span className={`inline-flex items-center gap-0.5 text-[10px] font-medium ${trend >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
            {trend >= 0 ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}{pct(Math.abs(trend))}
          </span>
        )}
        {subtitle && <span className="text-[10px] text-muted-foreground">{subtitle}</span>}
      </div>
    </div>
  );
});
