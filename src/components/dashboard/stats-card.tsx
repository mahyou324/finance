import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { ReactNode } from 'react';

type StatsCardProps = {
  title: string;
  value: string;
  change?: string;
  icon?: ReactNode;
  negative?: boolean;
};

export function StatsCard({ title, value, change, icon, negative }: StatsCardProps) {
  const isPositive = change && change.startsWith('+');
  return (
    <Card className={`glass-card group relative overflow-hidden ${negative ? 'ring-2 ring-destructive/60 animate-pulse' : ''}`}>
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10">
        <CardTitle className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">{title}</CardTitle>
        <div className={`p-2 bg-white/5 rounded-full group-hover:scale-110 transition-all duration-300 ${negative ? 'group-hover:bg-destructive/30' : 'group-hover:bg-primary/20'}`}>
          {icon}
        </div>
      </CardHeader>
      <CardContent className="relative z-10">
        <div className={`text-3xl font-extrabold tracking-tight mt-2 ${negative ? 'text-destructive' : ''}`}>{value}</div>
        {change && (
          <p
            className={`text-sm mt-1 font-medium ${
              isPositive ? 'text-green-500' : 'text-red-400'
            }`}
          >
            {change} <span className="text-muted-foreground font-normal ml-1">vs mois dernier</span>
          </p>
        )}
      </CardContent>
    </Card>
  );
}
