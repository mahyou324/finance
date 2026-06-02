'use client';

import { useState, useEffect } from 'react';
import { Line, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';
import { generateCashFlowForecast, type ForecastResult } from '@/lib/cash-flow-forecast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, TrendingUp, TrendingDown, RefreshCw, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function CashflowChart() {
  const [forecast, setForecast] = useState<ForecastResult | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const loadForecast = () => {
    setLoading(true);
    try {
      const result = generateCashFlowForecast(6);
      setForecast(result);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally { setLoading(false); }
  };

  useEffect(() => { loadForecast(); }, []);

  const chartConfig = {
    actualIncome: { label: 'Revenus réels', color: 'hsl(var(--chart-1))' },
    actualExpenses: { label: 'Dépenses réelles', color: 'hsl(var(--destructive))' },
    forecastedIncome: { label: 'Prévision revenus', color: 'hsl(var(--chart-1))' },
    forecastedExpenses: { label: 'Prévision dépenses', color: 'hsl(var(--destructive))' },
  } satisfies ChartConfig;

  const allData = [
    ...(forecast?.history || []).map(h => ({ month: h.label, Revenus: h.actualIncome, Dépenses: h.actualExpenses, Prévisions: false })),
    ...(forecast?.forecast || []).map(f => ({ month: f.label, Revenus: f.forecastedIncome, Dépenses: f.forecastedExpenses, Prévisions: true, confidence: f.confidence })),
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Flux de Trésorerie & Prévisions IA</CardTitle>
            <CardDescription>Analyse et prévision des encaissements et décaissements</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={loadForecast} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
        </CardHeader>
        <CardContent>
          {forecast && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              <Card className="bg-muted/30 p-3 text-center">
                <p className="text-xs text-muted-foreground">Revenus projetés</p>
                <p className="text-lg font-bold text-green-600">{forecast.totalProjectedIncome.toLocaleString()} DZD</p>
              </Card>
              <Card className="bg-muted/30 p-3 text-center">
                <p className="text-xs text-muted-foreground">Dépenses projetées</p>
                <p className="text-lg font-bold text-red-600">{forecast.totalProjectedExpenses.toLocaleString()} DZD</p>
              </Card>
              <Card className="bg-muted/30 p-3 text-center">
                <p className="text-xs text-muted-foreground">Résultat net projeté</p>
                <p className={`text-lg font-bold ${forecast.netProjected >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {forecast.netProjected >= 0 ? '+' : ''}{forecast.netProjected.toLocaleString()} DZD
                </p>
              </Card>
              <Card className="bg-muted/30 p-3 text-center">
                <p className="text-xs text-muted-foreground">Niveau de risque</p>
                <Badge variant={forecast.riskLevel === 'high' ? 'destructive' : forecast.riskLevel === 'medium' ? 'default' : 'secondary'} className="mt-1">
                  {forecast.riskLevel === 'high' ? 'Élevé' : forecast.riskLevel === 'medium' ? 'Moyen' : 'Faible'}
                </Badge>
              </Card>
            </div>
          )}

          <ChartContainer config={chartConfig} className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={allData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={v => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 10 }} />
                <Tooltip content={<ChartTooltipContent formatter={(value) => `${Number(value).toLocaleString()} DZD`} />} />
                <Legend />
                <Bar dataKey="Revenus" fill="hsl(var(--chart-1))" opacity={0.85} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Dépenses" fill="hsl(var(--destructive))" opacity={0.85} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>

          {forecast?.recommendation && (
            <div className={`mt-4 p-3 rounded-xl text-sm flex items-start gap-2 ${
              forecast.riskLevel === 'high' ? 'bg-red-50 border border-red-200 text-red-800' :
              forecast.riskLevel === 'medium' ? 'bg-yellow-50 border border-yellow-200 text-yellow-800' :
              'bg-green-50 border border-green-200 text-green-800'
            }`}>
              {forecast.riskLevel === 'high' ? <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" /> :
               forecast.riskLevel === 'medium' ? <TrendingDown className="h-5 w-5 shrink-0 mt-0.5" /> :
               <TrendingUp className="h-5 w-5 shrink-0 mt-0.5" />}
              <p className="text-xs">{forecast.recommendation}</p>
            </div>
          )}

          {forecast && (
            <div className="mt-4">
              <h4 className="text-xs font-semibold mb-2">Niveaux de confiance des prévisions</h4>
              <div className="flex gap-2 flex-wrap">
                {forecast.forecast.map((f, i) => (
                  <div key={i} className="text-[9px] bg-muted/30 px-2 py-1 rounded">
                    {f.label}: <strong>{(f.confidence * 100).toFixed(0)}%</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
