'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Loader2, RefreshCw } from 'lucide-react';
import { getCachedContext, computeConfidence, detectAnomalies, invalidateContextCache, getTrends } from '@/ai/providers/local-engine';
import type { RichContext } from '@/ai/types';
import { Button } from '@/components/ui/button';
import { checkForzaAIStatus } from '@/lib/forza-ai';
import { listOllamaModels, type OllamaModel } from '@/ai/providers/forza-ai';
import { AIModelCard, AIConfidenceCard, AITrendsCard, AIRiskCard, AIContextCard, AIAnomaliesCard, AICacheCard } from '@/components/ai/ai-status-cards';

type StatusData = {
  ctx: RichContext;
  confidence: { level: string; score: number; label: string };
  anomalies: { summary: string; anomalies: Array<{ severity: string; description: string; potentialCause: string; recommendation?: string }>; riskScore: number; overallHealth: string };
  trends: { revenueChange: number | null; marginChange: number | null; labels: string[] };
};

export default function AIStatusPage() {
  const { language } = useLanguage();
  const [data, setData] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [forzaStatus, setForzaStatus] = useState<{ available: boolean; model?: string } | null>(null);
  const [ollamaModels, setOllamaModels] = useState<OllamaModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');

  useEffect(() => {
    checkForzaAIStatus().then(s => {
      setForzaStatus(s);
      setSelectedModel(s.model || 'qwen2.5:3b');
    }).catch(() => setForzaStatus({ available: false }));
    listOllamaModels().then(models => {
      setOllamaModels(models);
      if (models.length > 0 && !selectedModel) {
        const saved = localStorage.getItem('forsa_ollama_model');
        setSelectedModel(saved && models.some(m => m.name === saved) ? saved : models[0].name);
      }
    }).catch(() => {});
  }, []);

  const handleModelChange = (model: string) => {
    setSelectedModel(model);
    localStorage.setItem('forsa_ollama_model', model);
  };

  useEffect(() => {
    setLoading(true);
    try {
      const ctx = getCachedContext();
      setData({ ctx, confidence: computeConfidence(ctx), anomalies: detectAnomalies(ctx), trends: getTrends(ctx) });
    } catch { setData(null); }
    setLoading(false);
  }, [refreshKey]);

  if (loading || !data) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-headline tracking-tight">{language === 'ar' ? 'تشخيص الذكاء الاصطناعي' : 'Diagnostic IA'}</h1>
          <p className="text-muted-foreground mt-1">{language === 'ar' ? 'حالة المحرك ونوعية البيانات' : 'État du moteur et qualité des données'}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { invalidateContextCache(); setRefreshKey(k => k + 1); }}>
          <RefreshCw className="h-4 w-4 mr-2" />{language === 'ar' ? 'تحديث' : 'Actualiser'}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <AIModelCard forzaStatus={forzaStatus} ollamaModels={ollamaModels} selectedModel={selectedModel} onModelChange={handleModelChange} language={language} />
        <AIConfidenceCard confidence={data.confidence} language={language} />
        <AITrendsCard trends={data.trends} language={language} />
        <AIRiskCard anomalies={data.anomalies} language={language} />
      </div>

      <AIContextCard ctx={data.ctx} language={language} />
      <AIAnomaliesCard anomalies={data.anomalies} language={language} />
      <AICacheCard language={language} />
    </div>
  );
}
