'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Shield, AlertTriangle, Skull, Siren, CheckCircle2, RefreshCw, Eye, EyeOff } from 'lucide-react';
import { getFraudAlerts, acknowledgeAlert, clearAlerts, runFraudDetection, getFraudScore, type FraudAlert } from '@/lib/anti-fraud';

const SEVERITY_COLORS: Record<string, string> = {
  low: 'bg-blue-500/15 text-blue-500', medium: 'bg-amber-500/15 text-amber-500',
  high: 'bg-orange-500/15 text-orange-500', critical: 'bg-red-500/15 text-red-500',
};

const SEVERITY_ICON: Record<string, any> = {
  low: Eye, medium: AlertTriangle, high: Shield, critical: Skull,
};

export default function AntiFraudePage() {
  const { toast } = useToast();
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [score, setScore] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    const a = getFraudAlerts();
    setAlerts(a);
    setScore(getFraudScore());
    setLoading(false);
  };

  useEffect(() => { refresh(); const h = () => refresh(); window.addEventListener('forsa-fraud-alert', h); return () => window.removeEventListener('forsa-fraud-alert', h); }, []);

  const handleScan = () => {
    const newAlerts = runFraudDetection();
    refresh();
    toast({ title: 'Scan terminé', description: `${newAlerts.length} alertes détectées` });
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold font-headline tracking-tight"><Shield className="h-6 w-6 mr-2 inline text-red-500" />Anti-Fraude</h1><p className="text-muted-foreground text-sm">Détection intelligente d'anomalies et comportements suspects</p></div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleScan}><Siren className="h-3 w-3 mr-1" />Lancer un scan</Button>
          <Button variant="outline" size="sm" className="text-red-500" onClick={() => { clearAlerts(); refresh(); toast({ title: 'Alertes effacées' }); }}><EyeOff className="h-3 w-3 mr-1" />Tout effacer</Button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Card className="border-primary/10"><CardContent className="p-3 text-center">
          <p className="text-2xl font-bold font-headline" style={{ color: score?.score > 50 ? '#ef4444' : score?.score > 20 ? '#f59e0b' : '#22c55e' }}>{score?.score || 0}</p>
          <p className="text-[10px] text-muted-foreground">Score de risque</p>
          <Progress value={score?.score || 0} className={`h-1 mt-1 ${score?.score > 50 ? 'bg-red-500' : score?.score > 20 ? 'bg-amber-500' : 'bg-green-500'}`} />
        </CardContent></Card>
        <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-2xl font-bold font-headline">{score?.alerts || 0}</p><p className="text-[10px] text-muted-foreground">Alertes actives</p></CardContent></Card>
        <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-red-500">{score?.critical || 0}</p><p className="text-[10px] text-muted-foreground">Critiques</p></CardContent></Card>
        <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-orange-500">{score?.high || 0}</p><p className="text-[10px] text-muted-foreground">Élevées</p></CardContent></Card>
      </div>

      <Tabs defaultValue="all" className="w-full">
        <TabsList>
          <TabsTrigger value="all">Toutes</TabsTrigger>
          <TabsTrigger value="critical">Critiques</TabsTrigger>
          <TabsTrigger value="high">Élevées</TabsTrigger>
          <TabsTrigger value="acknowledged">Traitées</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="space-y-2">{alerts.filter(a => !a.acknowledged).length === 0 ? <EmptyState /> : alerts.filter(a => !a.acknowledged).map(a => <AlertCard key={a.timestamp} alert={a} onAck={() => { acknowledgeAlert(a.timestamp); refresh(); }} />)}</TabsContent>
        <TabsContent value="critical" className="space-y-2">{alerts.filter(a => a.severity === 'critical' && !a.acknowledged).map(a => <AlertCard key={a.timestamp} alert={a} onAck={() => { acknowledgeAlert(a.timestamp); refresh(); }} />)}</TabsContent>
        <TabsContent value="high" className="space-y-2">{alerts.filter(a => a.severity === 'high' && !a.acknowledged).map(a => <AlertCard key={a.timestamp} alert={a} onAck={() => { acknowledgeAlert(a.timestamp); refresh(); }} />)}</TabsContent>
        <TabsContent value="acknowledged" className="space-y-2">{alerts.filter(a => a.acknowledged).map(a => <AlertCard key={a.timestamp} alert={a} onAck={() => {}} />)}</TabsContent>
      </Tabs>
    </div>
  );
}

function AlertCard({ alert, onAck }: { alert: FraudAlert; onAck: () => void }) {
  const Icon = SEVERITY_ICON[alert.severity] || AlertTriangle;
  return (
    <Card className={`border ${alert.severity === 'critical' ? 'border-red-500/30' : alert.severity === 'high' ? 'border-orange-500/20' : 'border-primary/10'}`}>
      <CardContent className="p-3 flex items-start gap-3">
        <div className={`p-1.5 rounded ${SEVERITY_COLORS[alert.severity]}`}><Icon className="h-4 w-4" /></div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2"><span className="text-xs font-medium">{alert.ruleName}</span><Badge className={SEVERITY_COLORS[alert.severity] + ' text-[8px]'}>{alert.severity}</Badge><Badge variant="outline" className="text-[8px]">{alert.category}</Badge></div>
          <p className="text-[10px] text-muted-foreground mt-0.5">{alert.message}</p>
          <div className="flex items-center gap-2 mt-1"><span className="text-[8px] text-muted-foreground">Score: {alert.score}/100</span><span className="text-[8px] text-muted-foreground">{new Date(alert.timestamp).toLocaleString('fr-FR')}</span></div>
        </div>
        {!alert.acknowledged && <Button variant="ghost" size="sm" className="h-6 shrink-0" onClick={onAck}><CheckCircle2 className="h-3 w-3 text-green-500" /></Button>}
      </CardContent>
    </Card>
  );
}

function EmptyState() {
  return <Card><CardContent className="p-8 text-center text-xs text-muted-foreground"><Shield className="h-10 w-10 mx-auto mb-2 text-green-500 opacity-50" />Aucune alerte — tout est sous contrôle</CardContent></Card>;
}
