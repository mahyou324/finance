'use client';

import { useState } from 'react';
import { aiService } from '@/ai/service';
import type { AnomalyReport } from '@/ai/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, AlertTriangle, ShieldCheck, ScanSearch, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function AnomalyDetector() {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AnomalyReport | null>(null);
  const { toast } = useToast();

  const handleAnalyze = async () => {
    setLoading(true);
    setReport(null);
    try {
      const result = await aiService.detectAnomalies();
      setReport(result);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur d\'Analyse', description: error.message || 'Impossible d\'analyser les données.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Analyse Automatique des Anomalies
          </CardTitle>
          <CardDescription>
            L'IA analyse en temps réel vos données financières, stocks et transactions pour détecter les anomalies, fraudes et erreurs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex gap-3">
            <Button onClick={handleAnalyze} disabled={loading} size="lg" className="rounded-xl shadow-md">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ScanSearch className="mr-2 h-4 w-4" />}
              {loading ? 'Analyse en cours...' : 'Lancer l\'Analyse Complète'}
            </Button>
            {report && (
              <Button variant="outline" onClick={handleAnalyze} disabled={loading} className="rounded-xl">
                <RefreshCw className="mr-2 h-4 w-4" /> Actualiser
              </Button>
            )}
          </div>

          {loading && (
            <div className="flex flex-col items-center justify-center py-16 space-y-4 border border-dashed rounded-xl bg-muted/10">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground animate-pulse">Analyse des données en cours...</p>
              <div className="flex gap-1.5">
                <span className="h-2 w-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="h-2 w-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="h-2 w-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}

          {report && !loading && (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl flex items-center gap-4 ${
                report.overallHealth === 'good' ? 'bg-green-50 border border-green-200' :
                report.overallHealth === 'fair' ? 'bg-yellow-50 border border-yellow-200' :
                'bg-red-50 border border-red-200'
              }`}>
                <div className={`p-3 rounded-full ${
                  report.overallHealth === 'good' ? 'bg-green-100 text-green-600' :
                  report.overallHealth === 'fair' ? 'bg-yellow-100 text-yellow-600' :
                  'bg-red-100 text-red-600'
                }`}>
                  {report.overallHealth === 'good' ? <ShieldCheck className="h-7 w-7" /> : <AlertTriangle className="h-7 w-7" />}
                </div>
                <div>
                  <h3 className="font-bold text-lg">
                    Santé Globale: {report.overallHealth === 'good' ? 'Bonne' : report.overallHealth === 'fair' ? 'Moyenne' : 'Critique'}
                  </h3>
                  <div className="flex items-center gap-4 mt-1 text-sm">
                    <span className="text-muted-foreground">Score de Risque: <strong>{report.riskScore}/100</strong></span>
                    <span className="text-muted-foreground">Anomalies: <strong>{report.anomalies.length}</strong></span>
                  </div>
                  <p className="text-sm mt-2">{report.summary}</p>
                </div>
              </div>

              {report.anomalies.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="font-semibold text-sm">Anomalies Détectées</h3>
                  {report.anomalies.map((a, i) => (
                    <Card key={i} className={`border-l-4 ${
                      a.severity === 'high' ? 'border-l-red-500' :
                      a.severity === 'medium' ? 'border-l-yellow-500' : 'border-l-blue-500'
                    }`}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          {a.severity === 'high' ? <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" /> :
                           a.severity === 'medium' ? <AlertTriangle className="h-5 w-5 text-yellow-500 mt-0.5 shrink-0" /> :
                           <ShieldCheck className="h-5 w-5 text-blue-500 mt-0.5 shrink-0" />}
                          <div className="space-y-1.5 text-sm">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{a.description}</span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                                a.severity === 'high' ? 'bg-red-100 text-red-700' :
                                a.severity === 'medium' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
                              }`}>{a.severity}</span>
                            </div>
                            <p className="text-xs text-muted-foreground"><span className="font-medium">Cause:</span> {a.potentialCause}</p>
                            <p className="text-xs text-muted-foreground"><span className="font-medium">Recommandation:</span> {a.recommendation}</p>
                            <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{a.category}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 border-2 border-dashed rounded-xl bg-muted/10">
                  <ShieldCheck className="mx-auto h-12 w-12 text-green-500" />
                  <p className="mt-3 font-semibold text-sm">Aucune anomalie détectée</p>
                  <p className="text-xs text-muted-foreground mt-1">Tous vos indicateurs sont dans les normes.</p>
                </div>
              )}
            </div>
          )}

          {!report && !loading && (
            <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed rounded-xl bg-muted/10">
              <ScanSearch className="h-14 w-14 text-muted-foreground/40 mb-4" />
              <p className="text-muted-foreground font-medium">Cliquez sur "Lancer l'Analyse Complète"</p>
              <p className="text-xs text-muted-foreground mt-1">L'IA analysera vos données financières, stocks, RH et transactions</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
