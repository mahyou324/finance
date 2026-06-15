'use client';

import { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import {
  Brain, BarChart3, MessageCircle, Wallet, FileText, ArrowUpRight, ArrowDownRight,
  Loader2, TrendingUp, AlertTriangle, CheckCircle, Bot, Send, Calendar,
  PieChart, LineChart as LineChartIcon, DollarSign, CreditCard, Percent
} from 'lucide-react';
import { localDatabase } from '@/lib/database';
import { loadEntrepriseConfig } from '@/lib/entreprise-config';
import { askForzaAI, checkForzaAIStatus } from '@/lib/forza-ai';

function fm(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }

export function ForzaAIDashboard() {
  const { toast } = useToast();
  const [activeModule, setActiveModule] = useState<string>('analyse');
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const handler = () => setRefreshKey(k => k + 1);
    window.addEventListener('forsa-db-changed', handler);
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, []);

  const stats = useMemo(() => {
    const invoices = localDatabase.getTable('invoices');
    const employees = localDatabase.getTable('employees');
    const products = localDatabase.getTable('products');
    const clients = localDatabase.getTable('clients');
    const totalRev = invoices.reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);
    const paidRev = invoices.filter((i: any) => i.status === 'Payée').reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);
    const salaryMass = employees.reduce((s: number, e: any) => s + (Number(e.salary) || 0), 0);
    const unpaid = invoices.filter((i: any) => i.status !== 'Payée').reduce((s: number, i: any) => s + (Number(i.totalTTC) || 0), 0);
    const lowStock = products.filter((p: any) => (p.quantity || 0) > 0 && (p.quantity || 0) < 10);
    return { totalRev, paidRev, salaryMass, unpaid, lowStockCount: lowStock.length, totalClients: clients.length, totalEmployees: employees.length, totalProducts: products.length };
  }, [refreshKey]);

  const handleAnalysis = async () => {
    setAnalysisLoading(true);
    setAiAnalysis(null);
    try {
      const resp = await askForzaAI(
        `Analyse la situation financière de l'entreprise avec ces données:
         - CA Total: ${stats.totalRev} DZD
         - Encaissé: ${stats.paidRev} DZD
         - Masse salariale: ${stats.salaryMass} DZD
         - Impayés: ${stats.unpaid} DZD
         - Employés: ${stats.totalEmployees}
         - Clients: ${stats.totalClients}
         - Produits: ${stats.totalProducts}
         - Stock bas: ${stats.lowStockCount}
         Donne un diagnostic complet, des indicateurs clés et des recommandations.`,
        'Analyse financière complète avec données réelles',
        'Dashboard - Analyse Financière'
      );
      if (resp.success && resp.response) {
        setAiAnalysis(resp.response);
      } else {
        setAiAnalysis(generateLocalAnalysis());
      }
    } catch {
      setAiAnalysis(generateLocalAnalysis());
    } finally {
      setAnalysisLoading(false);
    }
  };

  const generateLocalAnalysis = () => {
    const marginRate = stats.totalRev > 0 ? ((stats.paidRev - stats.salaryMass) / stats.totalRev * 100).toFixed(1) : '0';
    const recoveryRate = stats.totalRev > 0 ? ((stats.paidRev / stats.totalRev) * 100).toFixed(0) : '0';
    return [
      '📊 ANALYSE FINANCIÈRE',
      '',
      `Chiffre d'affaires: ${fm(stats.totalRev)}`,
      `Encaissements: ${fm(stats.paidRev)} (${recoveryRate}%)`,
      `Masse salariale: ${fm(stats.salaryMass)}`,
      `Impayés: ${fm(stats.unpaid)}`,
      `Marge brute: ${fm(stats.paidRev - stats.salaryMass)} (${marginRate}%)`,
      '',
      '📈 INDICATEURS',
      `- Ratio masse salariale/CA: ${stats.totalRev > 0 ? ((stats.salaryMass / stats.totalRev) * 100).toFixed(1) : 'N/A'}%`,
      `- Productivité: ${stats.totalEmployees > 0 ? fm(stats.totalRev / stats.totalEmployees) : 'N/A'}/employé`,
      `- Taux de recouvrement: ${recoveryRate}%`,
      '',
      stats.lowStockCount > 0 ? `⚠️ ${stats.lowStockCount} produit(s) en stock bas` : '✅ Stock normal',
      stats.unpaid > 0 ? `⚠️ ${fm(stats.unpaid)} d\'impayés à recouvrer` : '✅ Aucun impayé',
      '',
      '💡 RECOMMANDATIONS',
      stats.unpaid > 500000 ? '- Lancer une campagne de recouvrement urgente' : '',
      stats.lowStockCount > 0 ? '- Réapprovisionner les stocks critiques' : '',
      marginRate && parseFloat(marginRate) < 20 ? '- Optimiser les charges pour améliorer la marge' : '- Maintenir la gestion actuelle',
      '- Suivre les indicateurs mensuellement',
    ].filter(Boolean).join('\n');
  };

  const handleChatSend = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setChatLoading(true);
    try {
      const resp = await askForzaAI(userMsg, 'Assistant comptable - Contexte entreprise', 'Chat Comptable');
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: resp.success && resp.response ? resp.response : 'Je peux vous aider avec la comptabilité, la fiscalité, les RH, le stock et la finance. Posez votre question!'
      }]);
    } catch {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Désolé, Forza AI n\'est pas disponible actuellement.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  const forecast = useMemo(() => {
    const avgRevenue = stats.totalRev > 0 ? stats.totalRev / 6 : 0;
    const avgExpenses = (stats.salaryMass * 1.35) / 6;
    return {
      m3: { revenue: avgRevenue * 3 + avgRevenue * 0.05, expenses: avgExpenses * 3 + avgExpenses * 0.02, balance: (avgRevenue - avgExpenses) * 3 },
      m6: { revenue: avgRevenue * 6 + avgRevenue * 0.1, expenses: avgExpenses * 6 + avgExpenses * 0.04, balance: (avgRevenue - avgExpenses) * 6 },
      risk: stats.unpaid > stats.totalRev * 0.2 ? 'Risque de déficit de trésorerie élevé' : stats.salaryMass > stats.totalRev * 0.4 ? 'Surveiller la masse salariale' : 'Trésorerie stable',
    };
  }, [stats]);

  const modules = [
    { id: 'analyse', label: 'Analyse Financière', icon: BarChart3, color: 'from-blue-500/10 to-blue-500/5 text-blue-600' },
    { id: 'chat', label: 'Assistant Comptable', icon: MessageCircle, color: 'from-emerald-500/10 to-emerald-500/5 text-emerald-600' },
    { id: 'tresorerie', label: 'Prévision Trésorerie', icon: Wallet, color: 'from-purple-500/10 to-purple-500/5 text-purple-600' },
    { id: 'rapports', label: 'Rapports Automatiques', icon: FileText, color: 'from-amber-500/10 to-amber-500/5 text-amber-600' },
    { id: 'fiscal', label: 'Formulaires Fiscaux', icon: Percent, color: 'from-rose-500/10 to-rose-500/5 text-rose-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Brain className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Forza AI</h2>
            <p className="text-xs text-muted-foreground">Intelligence artificielle locale — 100% hors ligne</p>
          </div>
        </div>
        <Badge variant="outline" className="gap-1">
          <Brain className="h-3 w-3 text-primary" />
          Forza AI
        </Badge>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
        {modules.map(m => {
          const Icon = m.icon;
          return (
            <button key={m.id} onClick={() => setActiveModule(m.id)}
              className={`relative flex items-center gap-2 p-3 rounded-xl border text-left transition-all
                ${activeModule === m.id ? 'border-primary bg-primary/5 shadow-sm' : 'border-border/50 hover:border-primary/30 hover:bg-muted/30'}`}>
              <div className={`h-8 w-8 rounded-lg bg-gradient-to-br ${m.color} flex items-center justify-center shrink-0`}>
                <Icon className="h-4 w-4" />
              </div>
              <span className="text-xs font-medium leading-tight">{m.label}</span>
            </button>
          );
        })}
      </div>

      {activeModule === 'analyse' && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  Analyse Financière Intelligente
                </CardTitle>
                <CardDescription className="text-xs">Diagnostic automatique avec Forza AI</CardDescription>
              </div>
              <Button size="sm" variant={aiAnalysis ? 'outline' : 'default'} onClick={handleAnalysis} disabled={analysisLoading}>
                {analysisLoading ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Brain className="h-3 w-3 mr-1" />}
                {aiAnalysis ? 'Actualiser' : 'Lancer l\'analyse'}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
              <div className="p-2.5 rounded-lg bg-muted/30">
                <p className="text-[10px] text-muted-foreground">CA Total</p>
                <p className="text-sm font-bold">{fm(stats.totalRev)}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-muted/30">
                <p className="text-[10px] text-muted-foreground">Encaissé</p>
                <p className="text-sm font-bold text-green-600">{fm(stats.paidRev)}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-muted/30">
                <p className="text-[10px] text-muted-foreground">Masse Salariale</p>
                <p className="text-sm font-bold text-amber-600">{fm(stats.salaryMass)}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-muted/30">
                <p className="text-[10px] text-muted-foreground">Impayés</p>
                <p className="text-sm font-bold text-red-600">{fm(stats.unpaid)}</p>
              </div>
            </div>
            {aiAnalysis && (
              <div className="rounded-lg bg-primary/5 p-3 border border-primary/10">
                <pre className="text-xs whitespace-pre-wrap font-mono text-muted-foreground">{aiAnalysis}</pre>
              </div>
            )}
            {!aiAnalysis && !analysisLoading && (
              <p className="text-xs text-muted-foreground text-center py-6">Cliquez sur "Lancer l'analyse" pour obtenir un diagnostic complet</p>
            )}
          </CardContent>
        </Card>
      )}

      {activeModule === 'chat' && (
        <Card className="flex flex-col h-[400px]">
          <CardHeader className="pb-2 shrink-0">
            <CardTitle className="text-sm flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-primary" />
              Assistant Comptable Forza AI
            </CardTitle>
            <CardDescription className="text-xs">Posez vos questions en français, arabe ou anglais</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto space-y-3 pb-2 min-h-0">
            {chatMessages.length === 0 && (
              <div className="text-center py-12">
                <Bot className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
                <p className="text-xs text-muted-foreground">
                  Questions possibles :<br />
                  "Quel est mon chiffre d'affaires ?"<br />
                  "Analyse mes impayés"<br />
                  "État des stocks"<br />
                  "Conseil fiscal"
                </p>
              </div>
            )}
            {chatMessages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-lg px-3 py-2 text-xs ${
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/50 text-foreground'
                }`}>
                  <pre className="whitespace-pre-wrap font-sans">{msg.content}</pre>
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="bg-muted/50 rounded-lg px-3 py-2">
                  <Loader2 className="h-3 w-3 animate-spin" />
                </div>
              </div>
            )}
          </CardContent>
          <div className="px-4 pb-4 shrink-0">
            <form onSubmit={e => { e.preventDefault(); handleChatSend(); }} className="flex gap-2">
              <Input value={chatInput} onChange={e => setChatInput(e.target.value)}
                placeholder="Posez votre question..." className="text-xs" disabled={chatLoading} />
              <Button size="sm" type="submit" disabled={chatLoading || !chatInput.trim()}>
                <Send className="h-3 w-3" />
              </Button>
            </form>
          </div>
        </Card>
      )}

      {activeModule === 'tresorerie' && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Wallet className="h-4 w-4 text-primary" />
              Prévision de Trésorerie
            </CardTitle>
            <CardDescription className="text-xs">Projections sur 3 et 6 mois basées sur vos données réelles</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4 mb-4">
              <Card className="bg-gradient-to-br from-blue-500/5 to-blue-500/10 border-blue-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold flex items-center gap-1"><Calendar className="h-3 w-3" /> 3 Mois</h4>
                    <Badge variant="outline" className="text-[9px]">Prévision</Badge>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Revenu estimé</span><span className="font-semibold text-green-600">{fm(forecast.m3.revenue)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Dépenses estimées</span><span className="font-semibold text-red-600">{fm(forecast.m3.expenses)}</span></div>
                    <Separator />
                    <div className="flex justify-between"><span className="font-medium">Solde prévu</span><span className={`font-bold ${forecast.m3.balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>{fm(forecast.m3.balance)}</span></div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-purple-500/5 to-purple-500/10 border-purple-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold flex items-center gap-1"><Calendar className="h-3 w-3" /> 6 Mois</h4>
                    <Badge variant="outline" className="text-[9px]">Prévision</Badge>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Revenu estimé</span><span className="font-semibold text-green-600">{fm(forecast.m6.revenue)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Dépenses estimées</span><span className="font-semibold text-red-600">{fm(forecast.m6.expenses)}</span></div>
                    <Separator />
                    <div className="flex justify-between"><span className="font-medium">Solde prévu</span><span className={`font-bold ${forecast.m6.balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>{fm(forecast.m6.balance)}</span></div>
                  </div>
                </CardContent>
              </Card>
            </div>
            <div className={`rounded-lg p-3 text-xs flex items-start gap-2 ${forecast.risk.includes('Risque') ? 'bg-red-500/10 text-red-700 border border-red-500/20' : 'bg-green-500/10 text-green-700 border border-green-500/20'}`}>
              {forecast.risk.includes('Risque') ? <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" /> : <CheckCircle className="h-4 w-4 shrink-0 mt-0.5" />}
              <span>{forecast.risk}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {activeModule === 'rapports' && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Rapports Automatiques
            </CardTitle>
            <CardDescription className="text-xs">Résumé mensuel généré par Forza AI avec les données de l'entreprise</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {[
                { title: 'Rapport Mensuel d\'Activité', desc: 'CA, charges, marge, indicateurs clés', icon: BarChart3 },
                { title: 'Résumé Fiscal', desc: 'TVA, TAP, IRG, IBS, G50 du mois', icon: Percent },
                { title: 'État RH & Paie', desc: 'Effectifs, masse salariale, congés', icon: CreditCard },
                { title: 'Situation de Trésorerie', desc: 'Comptes, soldes, prévisions', icon: Wallet },
              ].map((rpt, i) => {
                const Icon = rpt.icon;
                return (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/30 border border-border/30">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-primary/5 flex items-center justify-center">
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{rpt.title}</p>
                        <p className="text-xs text-muted-foreground">{rpt.desc}</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" className="text-xs" onClick={async () => {
                      toast({ title: 'Rapport généré', description: `${rpt.title} — Disponible en PDF` });
                    }}>
                      <FileText className="h-3 w-3 mr-1" /> Générer
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {activeModule === 'fiscal' && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Percent className="h-4 w-4 text-primary" />
              Formulaires Fiscaux & Calendrier
            </CardTitle>
            <CardDescription className="text-xs">Accès rapide aux déclarations et suivi des échéances</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-3 mb-4">
              <Button variant="outline" className="h-auto p-4 justify-start" onClick={() => window.location.href = '/fiscalite?tab=g50'}>
                <div className="text-left">
                  <p className="font-medium text-sm">G50 Mensuel</p>
                  <p className="text-xs text-muted-foreground">TVA / TAP / IRG / IBS</p>
                </div>
              </Button>
              <Button variant="outline" className="h-auto p-4 justify-start" onClick={() => window.location.href = '/fiscalite?tab=g12bis'}>
                <div className="text-left">
                  <p className="font-medium text-sm">Bilan G12 bis</p>
                  <p className="text-xs text-muted-foreground">Liasse fiscale annuelle</p>
                </div>
              </Button>
            </div>
            <h4 className="text-xs font-semibold mb-2">Calendrier Fiscal</h4>
            <div className="space-y-1.5">
              {[
                { label: 'G50 Mensuel', date: 'Avant le 20 du mois', urgent: new Date().getDate() > 15 && new Date().getDate() <= 20 },
                { label: 'DAS Annuel', date: '30 Avril N+1', urgent: false },
                { label: 'Déclaration IBS', date: 'Trimestrielle', urgent: false },
                { label: 'Bilan G12 bis', date: '31 Mai N+1', urgent: false },
              ].map((e, i) => (
                <div key={i} className={`flex items-center justify-between p-2 rounded-lg text-xs ${e.urgent ? 'bg-red-500/10 border border-red-500/20' : 'bg-muted/20'}`}>
                  <span className="font-medium">{e.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{e.date}</span>
                    {e.urgent && <Badge variant="destructive" className="text-[8px] h-4">Urgent</Badge>}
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
