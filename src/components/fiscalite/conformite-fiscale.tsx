'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AlertTriangle, CheckCircle2, XCircle, Info, Calendar, FileText, RefreshCw, TrendingUp } from 'lucide-react';
import { getComplianceScore, getTaxSummary, getUpcomingDeadlines, generateComplianceReport, calculateIRG, FISCAL_CALENDAR } from '@/lib/algeria-compliance';
import { TAX_CONFIG } from '@/lib/config';

export function ConformiteFiscale() {
  const [report, setReport] = useState<any>(null);
  const [deadlines, setDeadlines] = useState<any[]>([]);
  const [taxSummary, setTaxSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setReport(generateComplianceReport());
    setDeadlines(getUpcomingDeadlines(45));
    setTaxSummary(getTaxSummary());
    setLoading(false);
  };

  useEffect(() => { refresh(); window.addEventListener('forsa-db-changed', refresh); return () => window.removeEventListener('forsa-db-changed', refresh); }, []);

  if (loading) return <div className="flex justify-center p-8"><RefreshCw className="h-6 w-6 animate-spin" /></div>;

  const severityIcon = (s: string) => s === 'error' ? <XCircle className="h-3.5 w-3.5 text-red-500" /> : s === 'warning' ? <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> : <Info className="h-3.5 w-3.5 text-blue-500" />;
  const severityColor = (s: string) => s === 'error' ? 'bg-red-500/10 border-red-500/20' : s === 'warning' ? 'bg-amber-500/10 border-amber-500/20' : 'bg-blue-500/10 border-blue-500/20';

  return (
    <div className="space-y-4">
      {/* Score & Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-primary/10">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-headline">Score Conformité</CardTitle></CardHeader>
          <CardContent className="text-center">
            <div className="text-4xl font-bold font-headline mb-2">{report?.score || 0}%</div>
            <Progress value={report?.score || 0} className="mb-2" />
            <p className="text-xs text-muted-foreground">{report?.passed}/{report?.total} contrôles OK</p>
          </CardContent>
        </Card>
        <Card className="border-primary/10">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-headline"><Calendar className="h-3.5 w-3.5 mr-1 inline" />Échéances ({deadlines.length})</CardTitle></CardHeader>
          <CardContent>
            <ScrollArea className="h-[100px]">
              {deadlines.slice(0, 5).map((d: any, i: number) => (
                <div key={i} className="flex items-center gap-2 text-[10px] py-0.5 border-b border-muted/20 last:border-0">
                  <Badge variant="outline" className="text-[8px] px-1">{d.month}/{d.day}</Badge>
                  <span className="truncate">{d.label}</span>
                </div>
              ))}
            </ScrollArea>
          </CardContent>
        </Card>
        <Card className="border-primary/10">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-headline"><TrendingUp className="h-3.5 w-3.5 mr-1 inline" />Synthèse Fiscale</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-[10px]">
            <div className="flex justify-between"><span>TVA totale:</span><span className="font-medium">{taxSummary?.totalTVA?.toLocaleString('fr-FR') || 0} DA</span></div>
            <div className="flex justify-between"><span>IRG total:</span><span className="font-medium">{taxSummary?.totalIRG?.toLocaleString('fr-FR') || 0} DA</span></div>
            <div className="flex justify-between"><span>CNAS total:</span><span className="font-medium">{taxSummary?.totalCNAS?.toLocaleString('fr-FR') || 0} DA</span></div>
            <div className="flex justify-between"><span>CA HT:</span><span className="font-medium">{taxSummary?.totalHT?.toLocaleString('fr-FR') || 0} DA</span></div>
          </CardContent>
        </Card>
      </div>

      {/* Contrôles SCF / DGI */}
      <Card className="border-primary/10">
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div><CardTitle className="text-sm font-headline">Contrôles SCF & DGI</CardTitle><CardDescription className="text-[10px]">Vérification automatique de conformité fiscale et comptable</CardDescription></div>
          <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="h-3 w-3 mr-1" />Actualiser</Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {report?.controls?.map((c: any, i: number) => (
            <div key={i} className={`flex items-start gap-2 p-2 rounded border ${severityColor(c.severity)}`}>
              {severityIcon(c.severity)}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium">{c.code}</span>
                  <span className="text-xs">{c.label}</span>
                  {c.passed ? <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" /> : <XCircle className="h-3 w-3 text-red-500 shrink-0" />}
                </div>
                <p className="text-[10px] text-muted-foreground">{c.message}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Calendrier fiscal */}
      <Card className="border-primary/10">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-headline"><Calendar className="h-3.5 w-3.5 mr-1 inline" />Calendrier Fiscal Algérien</CardTitle><CardDescription className="text-[10px]">Prochaines échéances de déclaration</CardDescription></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            {deadlines.map((d: any, i: number) => (
              <div key={i} className="p-2 rounded bg-muted/20 border border-muted/30">
                <div className="flex items-center gap-1 mb-1">
                  <Badge variant="secondary" className="text-[8px] px-1">{d.month}/{d.day}</Badge>
                  <Badge variant="outline" className="text-[7px]">{d.periodicity}</Badge>
                </div>
                <p className="text-[9px] font-medium">{d.label}</p>
                <p className="text-[8px] text-muted-foreground">{d.concernedTax}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Barème IRG */}
      <Card className="border-primary/10">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-headline">Barème IRG 2024 (Mensuel)</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-[10px]">
              <thead><tr className="border-b"><th className="text-left py-1 pr-2">Tranche (DA)</th><th className="text-right py-1 px-2">Taux</th><th className="text-right py-1 pl-2">Exemple (60 000 DA)</th></tr></thead>
              <tbody>
                {TAX_CONFIG.irg.brackets.map((b: any, i: number) => (
                  <tr key={i} className="border-b border-muted/10">
                    <td className="py-1 pr-2">{b.min.toLocaleString()} - {b.max === Infinity ? '∞' : b.max.toLocaleString()}</td>
                    <td className="text-right py-1 px-2">{(b.rate * 100).toFixed(0)}%</td>
                    <td className="text-right py-1 pl-2">—</td>
                  </tr>
                ))}
                <tr className="font-medium">
                  <td className="py-1 pr-2">Exemple 60 000 DA</td>
                  <td className="text-right py-1 px-2">—</td>
                  <td className="text-right py-1 pl-2">{calculateIRG(60000).toLocaleString()} DA</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
