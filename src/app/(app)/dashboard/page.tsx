'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, AreaChart, Area } from 'recharts';
import { ChartContainer, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { DollarSign, TrendingUp, CreditCard, Package, Target, Wallet, Receipt, AlertCircle, Download, ArrowUpRight, ArrowDownRight, BarChart3, Users } from 'lucide-react';
import { exportToExcelSimple } from '@/lib/export-utils';
import { localDatabase } from '@/lib/database';
import { STOCK_CONFIG } from '@/lib/config';

const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
function fm(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }
function fmn(v: number) { return new Intl.NumberFormat('fr-DZ').format(v); }
function pct(v: number) { return `${v.toFixed(1)}%`; }

const KPI_COLORS = {
  blue: 'from-blue-500/10 to-blue-500/5 text-blue-600', emerald: 'from-emerald-500/10 to-emerald-500/5 text-emerald-600',
  rose: 'from-rose-500/10 to-rose-500/5 text-rose-600', amber: 'from-amber-500/10 to-amber-500/5 text-amber-600',
  purple: 'from-purple-500/10 to-purple-500/5 text-purple-600', cyan: 'from-cyan-500/10 to-cyan-500/5 text-cyan-600',
  orange: 'from-orange-500/10 to-orange-500/5 text-orange-600',
};

function KpiCard({ title, value, icon, trend, subtitle, color = 'blue' }: { title: string; value: string; icon: React.ReactNode; trend?: number; subtitle?: string; color?: string }) {
  return (
    <div className="kpi-card">
      <div className="flex items-start justify-between mb-1.5">
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{title}</span>
        <div className={`kpi-icon bg-gradient-to-br ${KPI_COLORS[color as keyof typeof KPI_COLORS]}`}>{icon}</div>
      </div>
      <div className="text-xl font-bold tracking-tight">{value}</div>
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
}

const chartConfig = { revenue: { label: 'Revenu', color: 'hsl(var(--chart-1))' }, expenses: { label: 'Dépenses', color: 'hsl(var(--chart-2))' }, profit: { label: 'Profit', color: 'hsl(var(--chart-3))' } } satisfies ChartConfig;

export default function DashboardPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      setInvoices(localDatabase.getTable('invoices')); setEmployees(localDatabase.getTable('employees'));
      setProducts(localDatabase.getTable('products')); setClients(localDatabase.getTable('clients'));
      setLeads(localDatabase.getTable('crm_leads')); setPurchaseOrders(localDatabase.getTable('purchase_orders'));
      setProjects(localDatabase.getTable('projects')); setLoading(false);
    };
    load(); window.addEventListener('forsa-db-changed', load);
    return () => window.removeEventListener('forsa-db-changed', load);
  }, []);

  const stats = useMemo(() => {
    const totalRev = invoices.reduce((s, i) => s + (i.totalTTC || 0), 0);
    const paidRev = invoices.filter(i => i.status === 'Payée').reduce((s, i) => s + (i.totalTTC || 0), 0);
    const pendingInvs = invoices.filter(i => i.status === 'En attente');
    const overdueInvs = invoices.filter(i => i.status === 'En retard');
    const salaryMass = employees.reduce((s, e) => s + ((e.salary || 0) * 1.25), 0);
    const activeEmp = employees.filter(e => e.status === 'active').length;
    const stockVal = products.reduce((s, p) => s + ((p.quantity || 0) * (p.price || 0)), 0);
    const lowStock = products.filter(p => (p.quantity || 0) > 0 && (p.quantity || 0) < (STOCK_CONFIG?.LOW_STOCK_THRESHOLD || 10));
    const openLeads = leads.filter((l: any) => l.status !== 'won' && l.status !== 'lost');
    return {
      totalRevenue: totalRev, paidRevenue: paidRev, pendingAmount: pendingInvs.reduce((s, i) => s + (i.totalTTC || 0), 0),
      overdueAmount: overdueInvs.reduce((s, i) => s + (i.totalTTC || 0), 0), pendingCount: pendingInvs.length, overdueCount: overdueInvs.length,
      salaryMass, activeEmp, stockVal, lowStockCount: lowStock.length, clientsCount: clients.length, openLeads: openLeads.length,
      activeProjects: projects.filter(p => p.status === 'active').length, pendingPOs: purchaseOrders.filter(p => p.status === 'brouillon' || p.status === 'confirmé').length,
      netProfit: paidRev - salaryMass,
    };
  }, [invoices, employees, products, clients, leads, purchaseOrders, projects]);

  const chartData = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setMonth(d.getMonth() - i); return { m: d.getMonth(), y: d.getFullYear(), label: MONTHS[d.getMonth()] }; }).reverse();
    return months.map(({ m, y, label }) => {
      const revenue = invoices.filter(i => { const d = new Date(i.issueDate); return d.getMonth() === m && d.getFullYear() === y && i.status === 'Payée'; }).reduce((s, i) => s + (i.totalTTC || 0), 0);
      const expenses = employees.reduce((s, e) => s + ((e.salary || 0) * 1.25), 0) / 6;
      return { month: label, revenue: Math.round(revenue), expenses: Math.round(expenses), profit: Math.round(revenue - expenses) };
    });
  }, [invoices, employees]);

  const recentInvoices = useMemo(() => [...invoices].sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime()).slice(0, 4), [invoices]);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="flex flex-col items-center gap-2"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /><p className="text-xs text-muted-foreground">Chargement...</p></div></div>;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Tableau de bord</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => exportToExcelSimple(recentInvoices, 'factures')} className="h-7 text-[11px] px-2.5">
          <Download className="mr-1.5 h-3 w-3" /> Export
        </Button>
      </div>

      {/* Alerts */}
      {(stats.overdueCount > 0 || stats.lowStockCount > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {stats.overdueCount > 0 && <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-destructive/10 text-[11px] font-medium text-destructive"><AlertCircle className="h-3 w-3" />{stats.overdueCount} facture(s) en retard ({fm(stats.overdueAmount)})</div>}
          {stats.lowStockCount > 0 && <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 text-[11px] font-medium text-amber-600"><Package className="h-3 w-3" />{stats.lowStockCount} produit(s) stock bas</div>}
        </div>
      )}

      {/* Primary KPIs */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Revenu Total" value={fm(stats.totalRevenue)} icon={<DollarSign className="h-4 w-4" />} color="blue" trend={15.2} />
        <KpiCard title="Profit Net" value={fm(stats.netProfit)} icon={<TrendingUp className="h-4 w-4" />} color="emerald" trend={stats.netProfit > 0 ? 8.3 : -2.1} />
        <KpiCard title="Masse Salariale" value={fm(stats.salaryMass)} icon={<CreditCard className="h-4 w-4" />} color="rose" subtitle={`${stats.activeEmp} employés`} />
        <KpiCard title="Valeur Stock" value={fm(stats.stockVal)} icon={<Package className="h-4 w-4" />} color="purple" subtitle={`${products.length} refs`} />
      </div>

      {/* Secondary KPIs */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <KpiCard title="Clients" value={fmn(stats.clientsCount)} icon={<Users className="h-3.5 w-3.5" />} color="cyan" />
        <KpiCard title="Leads" value={fmn(stats.openLeads)} icon={<Target className="h-3.5 w-3.5" />} color="orange" />
        <KpiCard title="Encaissé" value={fm(stats.paidRevenue)} icon={<Wallet className="h-3.5 w-3.5" />} color="emerald" subtitle={`${((stats.paidRevenue / (stats.totalRevenue || 1)) * 100).toFixed(0)}%`} />
        <KpiCard title="En attente" value={fm(stats.pendingAmount)} icon={<Receipt className="h-3.5 w-3.5" />} color="amber" />
        <KpiCard title="Stock bas" value={fmn(stats.lowStockCount)} icon={<AlertCircle className="h-3.5 w-3.5" />} color="rose" />
      </div>

      {/* Charts + Summary */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-1.5 px-4 pt-3"><div className="flex items-center justify-between"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Revenus vs Dépenses</CardTitle><Badge variant="secondary" className="text-[9px] h-4 px-1.5">6 mois</Badge></div></CardHeader>
          <CardContent className="px-4 pb-3">
            <ChartContainer config={chartConfig} className="h-[220px] w-full">
              <BarChart data={chartData}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10 }} tickFormatter={v => `${v / 1000000}M`} />
                <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} content={<ChartTooltipContent formatter={v => fm(Number(v))} />} />
                <Legend wrapperStyle={{ fontSize: '10px' }} />
                <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[3, 3, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenses" fill="var(--color-expenses)" radius={[3, 3, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card><CardHeader className="pb-0 px-4 pt-3"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Profit</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3">
              <ChartContainer config={chartConfig} className="h-[120px] w-full">
                <AreaChart data={chartData}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 9 }} />
                  <Tooltip content={<ChartTooltipContent formatter={v => fm(Number(v))} />} />
                  <Area type="monotone" dataKey="profit" stroke="var(--color-profit)" fill="var(--color-profit)" fillOpacity={0.12} strokeWidth={2} />
                </AreaChart>
              </ChartContainer>
              <div className="mt-2 flex items-center justify-between text-[11px]"><span className="text-muted-foreground">Marge</span><span className="font-semibold text-emerald-600">{pct(stats.totalRevenue > 0 ? (stats.paidRevenue - stats.salaryMass) / stats.totalRevenue * 100 : 0)}</span></div>
            </CardContent>
          </Card>
          <Card><CardContent className="p-3 space-y-1.5">
            {[
              ['Encaissements', fm(stats.paidRevenue), 'text-emerald-600'],
              ['En attente', fm(stats.pendingAmount), 'text-amber-600'],
              ['Retard', fm(stats.overdueAmount), 'text-destructive'],
              ['Projets', fmn(stats.activeProjects), ''],
              ['Commandes', fmn(stats.pendingPOs), ''],
            ].map(([label, val, clr]) => (
              <div key={label as string} className="flex justify-between text-[11px]"><span className="text-muted-foreground">{label}</span><span className={`font-semibold ${clr}`}>{val}</span></div>
            ))}
          </CardContent></Card>
        </div>
      </div>

      {/* Recent invoices */}
      {recentInvoices.length > 0 && (
        <Card><CardHeader className="pb-0 px-4 pt-3"><CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Factures récentes</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border/30">
              {recentInvoices.map((inv, i) => (
                <div key={inv.id} className={`flex items-center justify-between px-4 py-2.5 hover:bg-muted/20 transition-colors ${i === 0 ? '' : ''}`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-md bg-primary/8 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">{(inv.number || '').slice(-4)}</div>
                    <div className="min-w-0"><p className="text-sm font-medium truncate">{inv.clientName || 'Client'}</p><p className="text-[10px] text-muted-foreground truncate">{inv.number}</p></div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-semibold">{fm(inv.totalTTC || 0)}</span>
                    <Badge variant={inv.status === 'Payée' ? 'default' : inv.status === 'En retard' ? 'destructive' : 'secondary'} className="text-[9px] h-4 px-1.5">{inv.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
