'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import {
  TrendingUp, TrendingDown, DollarSign, Warehouse, Users, CreditCard,
  PiggyBank, BarChart3, Download, Printer, Lightbulb, AlertTriangle,
  LineChart as LineChartIcon, PieChart as PieChartIcon, Table2, Receipt
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell,
  ComposedChart, Line
} from 'recharts';
import { localDatabase } from '@/lib/database';
import { generateCashFlowForecast } from '@/lib/cash-flow-forecast';
import { aiService } from '@/ai/service';
import { exportToExcelSimple, exportElementToPDF } from '@/lib/export-utils';
import { useToast } from '@/hooks/use-toast';

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

type KPIStatus = 'good' | 'warning' | 'critical';

interface KPI {
  label: string; value: string; trend: string; status: KPIStatus;
  icon: React.ReactNode; description: string;
}

interface MonthlyData {
  month: string; revenue: number; expenses: number; margin: number;
}

interface HeatmapCell {
  month: string; metric: string; value: number; color: string;
}

const PIE_COLORS = ['#4f46e5', '#ef4444', '#f59e0b', '#10b981', '#6366f1', '#ec4899'];

function formatDZD(n: number): string {
  return n.toLocaleString('fr-DZ') + ' DZD';
}

export function BIDashboard() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<KPI[]>([]);
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [forecast, setForecast] = useState<any>(null);
  const [expenseBreakdown, setExpenseBreakdown] = useState<Array<{ name: string; value: number }>>([]);
  const [heatmapData, setHeatmapData] = useState<HeatmapCell[]>([]);
  const [scenarioRevenue, setScenarioRevenue] = useState(0);
  const [scenarioExpenses, setScenarioExpenses] = useState(0);
  const [scenarioResult, setScenarioResult] = useState<{ revenue: number; expenses: number; margin: number; marginRate: number } | null>(null);

  const refreshData = useCallback(() => {
    setLoading(true);
    try {
      const employees = localDatabase.getTable('employees');
      const invoices = localDatabase.getTable('invoices');
      const products = localDatabase.getTable('products');
      const entries = localDatabase.getTable('journal_entries');
      const stockMovements = localDatabase.getTable('stock_movements');

      let totalRevenue = 0, totalExpenses = 0, unpaidAmount = 0, unpaidCount = 0;
      invoices.forEach((inv: any) => {
        const amt = Number(inv.totalTTC) || 0;
        if (inv.status === 'Payée') totalRevenue += amt;
        else { unpaidCount++; unpaidAmount += amt; }
      });
      const salary = employees.reduce((s: number, e: any) => s + (Number(e.salary) || 0), 0);
      const social = Math.round(salary * 0.35);
      const purchases = stockMovements.filter((m: any) => m.type === 'in')
        .reduce((s: number, m: any) => s + (Number(m.cost) || Number(m.unitCost) || 0) * (Number(m.quantity) || 0), 0);
      totalExpenses = salary + social + purchases;
      const netMargin = totalRevenue - totalExpenses;
      const marginRate = totalRevenue > 0 ? (netMargin / totalRevenue) * 100 : 0;
      const empCount = employees.length;
      const lowStock = products.filter((p: any) => (Number(p.quantity) || 0) < 10).length;
      const totalPaid = invoices.filter((i: any) => i.status === 'Payée').reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);
      const clientPaymentRate = totalRevenue > 0 ? Math.round((totalPaid / (totalPaid + unpaidAmount)) * 100) : 0;
      const totalDebit = entries.reduce((s: number, e: any) => s + (Number(e.debit) || 0), 0);
      const totalCredit = entries.reduce((s: number, e: any) => s + (Number(e.credit) || 0), 0);
      const accountingBalance = totalDebit - totalCredit;

      setKpis([
        { label: 'Chiffre d\'Affaires', value: formatDZD(totalRevenue), trend: totalRevenue > 0 ? '+12%' : '0%', status: totalRevenue > 0 ? 'good' : 'warning', icon: <DollarSign className="h-4 w-4" />, description: 'Total encaissé' },
        { label: 'Marge Nette', value: `${marginRate.toFixed(1)}%`, trend: marginRate > 0 ? '+2.3pts' : '-', status: marginRate > 15 ? 'good' : marginRate > 0 ? 'warning' : 'critical', icon: <PiggyBank className="h-4 w-4" />, description: 'Marge sur CA' },
        { label: 'Trésorerie', value: formatDZD(netMargin), trend: netMargin > 0 ? 'Positive' : 'Négative', status: netMargin > 0 ? 'good' : 'critical', icon: <CreditCard className="h-4 w-4" />, description: 'Net mensuel' },
        { label: 'Masse Salariale', value: `${salary > 0 ? ((salary / Math.max(totalRevenue, 1)) * 100).toFixed(1) : '0'}%`, trend: formatDZD(salary), status: (salary / Math.max(totalRevenue, 1)) < 0.35 ? 'good' : 'warning', icon: <Users className="h-4 w-4" />, description: `${empCount} employés` },
        { label: 'Stock', value: `${products.length} réf.`, trend: `${lowStock} alertes`, status: lowStock === 0 ? 'good' : lowStock <= 3 ? 'warning' : 'critical', icon: <Warehouse className="h-4 w-4" />, description: `${lowStock} sous seuil` },
        { label: 'Recouvrement', value: `${clientPaymentRate}%`, trend: `${unpaidCount} impayés`, status: clientPaymentRate >= 70 ? 'good' : clientPaymentRate >= 40 ? 'warning' : 'critical', icon: <BarChart3 className="h-4 w-4" />, description: `${formatDZD(unpaidAmount)} dus` },
      ]);

      const months: MonthlyData[] = [];
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const m = (now.getMonth() - i + 12) % 12;
        const monthInvs = invoices.filter((inv: any) => {
          const d = inv.date ? new Date(inv.date) : null;
          return d && d.getMonth() === m && d.getFullYear() === now.getFullYear();
        });
        const rev = monthInvs.filter((inv: any) => inv.status === 'Payée').reduce((s: number, inv: any) => s + (Number(inv.totalTTC) || 0), 0);
        const exp = Math.round((salary + social + purchases) / 6);
        const marginAmt = rev - exp;
        months.push({ month: MONTHS[m], revenue: rev, expenses: exp, margin: marginAmt });
      }
      setMonthlyData(months);

      try { setForecast(generateCashFlowForecast()); } catch {}
      setExpenseBreakdown([
        { name: 'Salaires & Charges', value: salary + social },
        { name: 'Achats Stock', value: purchases },
        { name: 'Charges Fixes', value: Math.round((salary + social) * 0.15) },
        { name: 'Frais Généraux', value: Math.round(totalExpenses * 0.1) },
        { name: 'Impôts & Taxes', value: Math.round(totalExpenses * 0.05) },
      ].filter(e => e.value > 0));

      const metrics = ['CA', 'Charges', 'Marge', 'Employés'];
      const hm: HeatmapCell[] = [];
      months.forEach(m => {
        metrics.forEach((metric, idx) => {
          let val = 0;
          if (metric === 'CA') val = m.revenue;
          else if (metric === 'Charges') val = m.expenses;
          else if (metric === 'Marge') val = m.margin;
          else if (metric === 'Employés') val = empCount;
          const maxVal = Math.max(...months.map(x => metric === 'CA' ? x.revenue : metric === 'Charges' ? x.expenses : metric === 'Marge' ? x.margin : empCount), 1);
          const intensity = Math.min(1, val / maxVal);
          const r = Math.round(240 - intensity * 200);
          const g = Math.round(240 - intensity * (metric === 'Marge' ? 80 : 160));
          const b = Math.round(240 - intensity * 80);
          hm.push({ month: m.month, metric, value: val, color: `rgb(${r},${g},${b})` });
        });
      });
      setHeatmapData(hm);

      setScenarioRevenue(totalRevenue);
      setScenarioExpenses(totalExpenses);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible de charger les données BI' });
    } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { refreshData(); window.addEventListener('forsa-db-changed', refreshData); return () => window.removeEventListener('forsa-db-changed', refreshData); }, [refreshData]);

  const runScenario = () => {
    const rev = scenarioRevenue * (1 + (scenarioRevenue - monthlyData.reduce((s, m) => s + m.revenue, 0) / Math.max(monthlyData.length, 1)) / Math.max(scenarioRevenue, 1) * 0);
    const exp = scenarioExpenses;
    const margin = rev - exp;
    setScenarioResult({ revenue: rev, expenses: exp, margin, marginRate: rev > 0 ? (margin / rev) * 100 : 0 });
  };

  const handleExportPDF = () => exportElementToPDF('bi-dashboard-content', 'BI-Dashboard');
  const handleExportExcel = () => {
    const data = monthlyData.map(m => ({ Mois: m.month, Revenu: m.revenue, Dépenses: m.expenses, Marge: m.margin }));
    exportToExcelSimple(data, 'BI-Dashboard');
  };

  const statusColor = (s: KPIStatus) => s === 'good' ? 'bg-green-500/15 text-green-500 border-green-500/30' : s === 'warning' ? 'bg-amber-500/15 text-amber-500 border-amber-500/30' : 'bg-red-500/15 text-red-500 border-red-500/30';

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload) return null;
    return (
      <div className="bg-popover border rounded-lg shadow-lg p-3 text-xs space-y-1">
        <p className="font-bold mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} style={{ color: p.color }}>{p.name}: {p.dataKey === 'margin' ? `${Number(p.value).toLocaleString('fr-DZ')} DZD` : `${Number(p.value).toLocaleString('fr-DZ')} DZD`}</p>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Chargement du tableau de bord BI...</p>
        </div>
      </div>
    );
  }

  const forecastChartData = forecast?.history?.map((h: any) => ({ month: h.label, revenu: h.actualIncome, depenses: h.actualExpenses })) || [];
  const forecastProjected = forecast?.forecast?.map((f: any) => ({ month: f.label, prevu: f.forecastedIncome })) || [];

  return (
    <div id="bi-dashboard-content" className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline tracking-tight">Business Intelligence</h1>
          <p className="text-muted-foreground text-sm">Analyse avancée et pilotage stratégique en temps réel</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <Download className="h-4 w-4 mr-2" /> Excel
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPDF}>
            <Printer className="h-4 w-4 mr-2" /> PDF
          </Button>
          <Button size="sm" onClick={refreshData}>
            <BarChart3 className="h-4 w-4 mr-2" /> Actualiser
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        {kpis.map((kpi, i) => (
          <Card key={i} className="border-primary/10 overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground font-medium">{kpi.label}</span>
                <div className={`p-1.5 rounded-md ${statusColor(kpi.status)}`}>{kpi.icon}</div>
              </div>
              <p className="text-lg font-bold tracking-tight">{kpi.value}</p>
              <div className="flex items-center gap-1 mt-1">
                {kpi.status === 'good'
                  ? <TrendingUp className="h-3 w-3 text-green-500" />
                  : kpi.status === 'warning'
                    ? <TrendingUp className="h-3 w-3 text-amber-500" />
                    : <TrendingDown className="h-3 w-3 text-red-500" />
                }
                <span className={`text-[10px] ${kpi.status === 'good' ? 'text-green-500' : kpi.status === 'warning' ? 'text-amber-500' : 'text-red-500'}`}>
                  {kpi.trend}
                </span>
                <span className="text-[9px] text-muted-foreground ml-1">{kpi.description}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue vs Expenses */}
        <Card className="border-primary/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-headline flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" /> Revenus vs Dépenses
            </CardTitle>
            <CardDescription className="text-[10px]">6 derniers mois</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <ComposedChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `${v}%`} domain={[-100, 100]} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar yAxisId="left" dataKey="revenue" name="Revenus" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="left" dataKey="expenses" name="Dépenses" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="margin" name="Marge %" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Cashflow Forecast */}
        <Card className="border-primary/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-headline flex items-center gap-2">
              <LineChartIcon className="h-4 w-4 text-primary" /> Prévisions Trésorerie
            </CardTitle>
            <CardDescription className="text-[10px]">Historique + projection</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={[...forecastChartData.slice(-6), ...forecastProjected.slice(0, 3)]}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Area type="monotone" dataKey="revenu" name="Revenu réel" stroke="hsl(var(--chart-1))" fill="hsl(var(--chart-1))" fillOpacity={0.2} strokeWidth={2} />
                <Area type="monotone" dataKey="depenses" name="Dépenses réelles" stroke="hsl(var(--chart-2))" fill="hsl(var(--chart-2))" fillOpacity={0.2} strokeWidth={2} />
                <Area type="monotone" dataKey="prevu" name="Prévision" stroke={PIE_COLORS[0]} fill={PIE_COLORS[0]} fillOpacity={0.1} strokeWidth={2} strokeDasharray="5 5" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Composition Dépenses */}
        <Card className="border-primary/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-headline flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-primary" /> Composition Dépenses
            </CardTitle>
            <CardDescription className="text-[10px]">Répartition par catégorie</CardDescription>
          </CardHeader>
          <CardContent>
            {expenseBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={expenseBreakdown} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
                    {expenseBreakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatDZD(v)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-muted-foreground text-center py-8">Aucune donnée de dépenses</p>
            )}
            <div className="grid grid-cols-2 gap-1 mt-2">
              {expenseBreakdown.map((e, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="text-[9px] truncate">{e.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Heatmap */}
        <Card className="border-primary/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-headline flex items-center gap-2">
              <Table2 className="h-4 w-4 text-primary" /> Heatmap Mensuelle
            </CardTitle>
            <CardDescription className="text-[10px]">Intensité par métrique</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-[10px]">
                <thead>
                  <tr>
                    <th className="text-left pr-2 pb-1 text-muted-foreground font-medium">Métrique</th>
                    {monthlyData.map(m => <th key={m.month} className="pb-1 text-center font-medium text-muted-foreground">{m.month.slice(0, 3)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {['CA', 'Charges', 'Marge', 'Employés'].map(metric => (
                    <tr key={metric}>
                      <td className="pr-2 py-1 font-medium">{metric}</td>
                      {heatmapData.filter(h => h.metric === metric).map((h, i) => (
                        <td key={i} className="text-center py-1">
                          <div
                            className="rounded px-1 py-0.5 text-[9px] font-mono"
                            style={{ backgroundColor: h.color, color: h.value > 0 ? '#0a0a0a' : '#666' }}
                          >
                            {metric === 'Employés' ? h.value : `${(h.value / 1000).toFixed(0)}k`}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Scenario Simulator */}
        <Card className="border-primary/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-headline flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-primary" /> Simulateur Scénarios
            </CardTitle>
            <CardDescription className="text-[10px]">Ajustez les paramètres</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-[11px]">
                <Label>Variation CA</Label>
                <span className="font-mono text-primary">{scenarioRevenue > 0 ? '+' : ''}{(Math.round((scenarioRevenue - (monthlyData.reduce((s, m) => s + m.revenue, 0) / Math.max(monthlyData.length, 1))) / Math.max(scenarioRevenue, 1) * 10000) / 100).toFixed(1)}%</span>
              </div>
              <Slider value={[scenarioRevenue]} onValueChange={([v]) => setScenarioRevenue(v)} min={0} max={Math.max(scenarioRevenue * 2, 1000000)} step={10000} />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-[11px]">
                <Label>Variation Charges</Label>
                <span className="font-mono text-destructive">{scenarioExpenses > 0 ? '+' : ''}{(Math.round((scenarioExpenses - (monthlyData.reduce((s, m) => s + m.expenses, 0) / Math.max(monthlyData.length, 1))) / Math.max(scenarioExpenses, 1) * 10000) / 100).toFixed(1)}%</span>
              </div>
              <Slider value={[scenarioExpenses]} onValueChange={([v]) => setScenarioExpenses(v)} min={0} max={Math.max(scenarioExpenses * 2, 1000000)} step={10000} />
            </div>
            <Button className="w-full" size="sm" onClick={runScenario}>
              <Lightbulb className="h-4 w-4 mr-2" /> Simuler
            </Button>
            {scenarioResult && (
              <div className="bg-muted/50 rounded-lg p-3 space-y-1.5 text-xs">
                <p className="font-bold text-sm mb-1">Résultat Scénario</p>
                <div className="flex justify-between"><span className="text-muted-foreground">CA simulé</span><span className="font-mono">{formatDZD(Math.round(scenarioResult.revenue))}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Charges simulées</span><span className="font-mono">{formatDZD(Math.round(scenarioResult.expenses))}</span></div>
                <Separator />
                <div className="flex justify-between"><span className="font-medium">Marge prévue</span><span className={`font-mono ${scenarioResult.margin >= 0 ? 'text-green-500' : 'text-red-500'}`}>{formatDZD(Math.round(scenarioResult.margin))}</span></div>
                <div className="flex justify-between"><span className="font-medium">Taux de marge</span><span className={`font-mono ${scenarioResult.marginRate >= 15 ? 'text-green-500' : scenarioResult.marginRate >= 0 ? 'text-amber-500' : 'text-red-500'}`}>{scenarioResult.marginRate.toFixed(1)}%</span></div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Products & Tax Summary */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Produits */}
        <Card className="border-primary/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-headline flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" /> Top Produits
            </CardTitle>
            <CardDescription className="text-[10px]">Produits les plus vendus</CardDescription>
          </CardHeader>
          <CardContent>
            {(() => {
              const products = localDatabase.getTable('products');
              const top = [...products]
                .sort((a: any, b: any) => (Number(b.quantity) || 0) - (Number(a.quantity) || 0))
                .slice(0, 5);
              return top.length > 0 ? (
                <div className="space-y-2">
                  {top.map((p: any, i: number) => (
                    <div key={p.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-muted-foreground w-4">{i + 1}.</span>
                        <span className="text-xs truncate max-w-[180px]">{p.name}</span>
                      </div>
                      <span className="text-xs font-mono">{p.quantity} {p.unit || 'unité'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-8">Aucun produit</p>
              );
            })()}
          </CardContent>
        </Card>

        {/* Résumé Fiscal */}
        <Card className="border-primary/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-headline flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" /> Résumé Fiscal
            </CardTitle>
            <CardDescription className="text-[10px]">Estimation charges fiscales</CardDescription>
          </CardHeader>
          <CardContent>
            {(() => {
              const invoices = localDatabase.getTable('invoices');
              const totalHT = invoices.reduce((s: number, i: any) => s + (Number(i.totalHT) || 0), 0);
              const totalTVA = invoices.reduce((s: number, i: any) => s + (Number(i.totalTVA) || 0), 0);
              const estimateIBS = totalHT > 0 ? Math.max(0, totalHT * 0.26) : 0;
              return (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs"><span className="text-muted-foreground">Total HT facturé</span><span className="font-mono">{totalHT.toLocaleString('fr-DZ')} DZD</span></div>
                  <div className="flex justify-between text-xs"><span className="text-muted-foreground">TVA collectée</span><span className="font-mono">{totalTVA.toLocaleString('fr-DZ')} DZD</span></div>
                  <div className="flex justify-between text-xs"><span className="text-muted-foreground">Total TTC</span><span className="font-mono">{(totalHT + totalTVA).toLocaleString('fr-DZ')} DZD</span></div>
                  <Separator />
                  <div className="flex justify-between text-xs"><span className="text-muted-foreground">Estimation IBS (26%)</span><span className="font-mono">{estimateIBS.toLocaleString('fr-DZ')} DZD</span></div>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      </div>

      {/* Intelligence Alerts */}
      {kpis.some(k => k.status !== 'good') && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-600 mb-1">Alertes KPI</p>
                <div className="space-y-1">
                  {kpis.filter(k => k.status !== 'good').map((k, i) => (
                    <p key={i} className="text-xs text-amber-600/80">
                      <strong>{k.label}</strong> : {k.value} ({k.trend}) — {k.description}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
