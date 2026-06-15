'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Check, Cpu, BrainCircuit, TrendingUp, AlertTriangle, Database, ShieldCheck } from 'lucide-react';
import { LOW_STOCK_THRESHOLD } from '@/ai/providers/local-engine';
import type { OllamaModel } from '@/ai/providers/forza-ai';

interface AIStatusCardsProps {
  forzaStatus: { available: boolean; model?: string } | null;
  ollamaModels: OllamaModel[];
  selectedModel: string;
  onModelChange: (model: string) => void;
  confidence: { level: string; score: number; label: string };
  trends: { revenueChange: number | null; marginChange: number | null; labels: string[] };
  anomalies: { summary: string; anomalies: Array<{ severity: string; description: string; potentialCause: string; recommendation?: string }>; riskScore: number; overallHealth: string };
  ctx: {
    companyName: string;
    employeeCount: number;
    totalProducts: number;
    totalRevenue: number;
    netMargin: number;
    totalExpenses: number;
    unpaidInvoicesCount: number;
    unpaidInvoicesAmount: number;
    totalClients: number;
    totalSuppliers: number;
  };
  language: string;
}

export function AIModelCard({ forzaStatus, ollamaModels, selectedModel, onModelChange, language }: Pick<AIStatusCardsProps, 'forzaStatus' | 'ollamaModels' | 'selectedModel' | 'onModelChange' | 'language'>) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><Cpu className="h-4 w-4" />Forza AI</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2 mb-1">
          <div className={`h-2.5 w-2.5 rounded-full ${forzaStatus?.available ? 'bg-green-500 animate-pulse' : 'bg-amber-500'}`} />
          <span className="font-semibold text-sm">{forzaStatus?.available ? 'En ligne' : 'Hors ligne'}</span>
        </div>
        <p className="text-xs text-muted-foreground mb-2">Moteur IA local — 100% privé</p>
        {forzaStatus?.available && ollamaModels.length > 0 && (
          <div className="mt-2">
            <label className="text-[10px] text-muted-foreground block mb-1">{language === 'ar' ? 'النموذج النشط' : 'Modèle actif'}</label>
            <Select value={selectedModel} onValueChange={onModelChange}>
              <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ollamaModels.map(m => (
                  <SelectItem key={m.name} value={m.name} className="text-xs">
                    <span className="flex items-center gap-1">{m.name === selectedModel && <Check className="h-3 w-3" />}{m.name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {!forzaStatus?.available && (
          <div className="mt-2">
            <p className="text-[10px] text-muted-foreground">{language === 'ar' ? 'جاري تحميل qwen2.5:3b...' : 'Téléchargement de qwen2.5:3b en cours...'}</p>
            <div className="w-full h-1.5 bg-muted rounded-full mt-1 overflow-hidden">
              <div className="h-full bg-primary rounded-full animate-pulse" style={{ width: '95%' }} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function AIConfidenceCard({ confidence, language }: Pick<AIStatusCardsProps, 'confidence' | 'language'>) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><BrainCircuit className="h-4 w-4" />{language === 'ar' ? 'ثقة البيانات' : 'Confiance des données'}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-4xl font-bold mb-1">{confidence.score}<span className="text-lg text-muted-foreground">/100</span></div>
        <Badge variant={confidence.level === 'élevée' ? 'default' : confidence.level === 'moyenne' ? 'secondary' : 'outline'}>{confidence.level}</Badge>
      </CardContent>
    </Card>
  );
}

export function AITrendsCard({ trends, language }: Pick<AIStatusCardsProps, 'trends' | 'language'>) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><TrendingUp className="h-4 w-4" />{language === 'ar' ? 'الاتجاهات' : 'Tendances'}</CardTitle>
      </CardHeader>
      <CardContent>
        {trends.labels.length > 0 ? (
          <div className="space-y-1">{trends.labels.map((label, i) => (<div key={i} className="text-sm">{label}</div>))}</div>
        ) : (
          <p className="text-sm text-muted-foreground">{language === 'ar' ? 'لا توجد بيانات تاريخية كافية' : 'Pas assez de données historiques'}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function AIRiskCard({ anomalies, language }: Pick<AIStatusCardsProps, 'anomalies' | 'language'>) {
  const healthColor = anomalies.overallHealth === 'good' ? 'text-green-500' : anomalies.overallHealth === 'fair' ? 'text-amber-500' : 'text-red-500';
  const HealthIcon = anomalies.overallHealth === 'good' ? ShieldCheck : AlertTriangle;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><AlertTriangle className="h-4 w-4" />{language === 'ar' ? 'المخاطر' : 'Risques'}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-4xl font-bold mb-1">{anomalies.riskScore}<span className="text-lg text-muted-foreground">/100</span></div>
        <div className={`flex items-center gap-1 text-sm ${healthColor}`}>
          <HealthIcon className="h-4 w-4" />
          {anomalies.overallHealth === 'good' ? (language === 'ar' ? 'جيد' : 'Bonne santé') : anomalies.overallHealth === 'fair' ? (language === 'ar' ? 'متوسط' : 'Dégradée') : (language === 'ar' ? 'حرج' : 'Critique')}
        </div>
      </CardContent>
    </Card>
  );
}

export function AIContextCard({ ctx, language }: Pick<AIStatusCardsProps, 'ctx' | 'language'>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Database className="h-5 w-5" />{language === 'ar' ? 'السياق الحالي' : 'Contexte actuel'}</CardTitle>
        <CardDescription>{language === 'ar' ? 'البيانات المستخدمة بواسطة ForsaAI لتحليلاتها' : 'Données utilisées par ForsaAI pour ses analyses'}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div><p className="text-sm text-muted-foreground">{language === 'ar' ? 'الشركة' : 'Entreprise'}</p><p className="font-medium">{ctx.companyName}</p></div>
          <div><p className="text-sm text-muted-foreground">{language === 'ar' ? 'الموظفون' : 'Employés'}</p><p className="font-medium">{ctx.employeeCount}</p></div>
          <div><p className="text-sm text-muted-foreground">{language === 'ar' ? 'المنتجات' : 'Produits'}</p><p className="font-medium">{ctx.totalProducts}</p></div>
          <div><p className="text-sm text-muted-foreground">{language === 'ar' ? 'الإيرادات' : 'CA'}</p><p className="font-medium">{ctx.totalRevenue.toLocaleString()} DZD</p></div>
          <div><p className="text-sm text-muted-foreground">{language === 'ar' ? 'الهامش' : 'Marge'}</p><p className="font-medium">{ctx.netMargin.toLocaleString()} DZD</p></div>
          <div><p className="text-sm text-muted-foreground">{language === 'ar' ? 'المصاريف' : 'Dépenses'}</p><p className="font-medium">{ctx.totalExpenses.toLocaleString()} DZD</p></div>
          <div><p className="text-sm text-muted-foreground">{language === 'ar' ? 'الفواتير غير المدفوعة' : 'Impayés'}</p><p className="font-medium">{ctx.unpaidInvoicesCount} ({ctx.unpaidInvoicesAmount.toLocaleString()} DZD)</p></div>
          <div><p className="text-sm text-muted-foreground">{language === 'ar' ? 'العملاء / الموردون' : 'Clients / Fournisseurs'}</p><p className="font-medium">{ctx.totalClients} / {ctx.totalSuppliers}</p></div>
        </div>
      </CardContent>
    </Card>
  );
}

export function AIAnomaliesCard({ anomalies, language }: Pick<AIStatusCardsProps, 'anomalies' | 'language'>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5" />{language === 'ar' ? 'الحالات الشاذة' : 'Anomalies détectées'}</CardTitle>
        <CardDescription>{anomalies.summary}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {anomalies.anomalies.map((a, i) => (
            <div key={i} className="border rounded-lg p-3">
              <div className="flex items-start gap-2">
                <Badge variant={a.severity === 'high' ? 'destructive' : a.severity === 'medium' ? 'secondary' : 'outline'} className="mt-0.5 shrink-0">{a.severity}</Badge>
                <div className="flex-1 min-w-0">
                  <p className="text-sm">{a.description}</p>
                  <p className="text-xs text-muted-foreground mt-1">{language === 'ar' ? 'السبب' : 'Cause'} : {a.potentialCause}</p>
                  {a.recommendation && <p className="text-xs text-muted-foreground">{language === 'ar' ? 'توصية' : 'Recommandation'} : {a.recommendation}</p>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function AICacheCard({ language }: { language: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Database className="h-5 w-5" />{language === 'ar' ? 'ذاكرة التخزين المؤقت' : 'Cache & seuils'}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
          <div><p className="text-muted-foreground">{language === 'ar' ? 'TTL التخزين المؤقت' : 'Cache TTL'}</p><p className="font-medium">10 secondes</p></div>
          <div><p className="text-muted-foreground">{language === 'ar' ? 'حد المخزون المنخفض' : 'Seuil stock bas'}</p><p className="font-medium">&lt; {LOW_STOCK_THRESHOLD} unités</p></div>
          <div><p className="text-muted-foreground">{language === 'ar' ? 'المزود النشط' : 'Moteur IA'}</p><p className="font-medium">Forza AI</p></div>
        </div>
      </CardContent>
    </Card>
  );
}
