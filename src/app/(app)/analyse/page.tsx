'use client';

import { useState } from 'react';
import { AnomalyDetector } from '@/components/analyse/anomaly-detector';
import { StrategicAdvisor } from '@/components/analyse/strategic-advisor';
import { BIDashboard } from '@/components/analyse/bi-dashboard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScanSearch, Lightbulb, BarChart3 } from 'lucide-react';

export default function AnalysePage() {
  const [tab, setTab] = useState('strategy');
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold font-headline tracking-tight">Analyse & Business Intelligence</h1>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-[600px] mb-8">
          <TabsTrigger value="strategy" className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4" />
            Conseiller Stratégique
          </TabsTrigger>
          <TabsTrigger value="bi" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            BI Dashboard
          </TabsTrigger>
          <TabsTrigger value="anomalies" className="flex items-center gap-2">
            <ScanSearch className="h-4 w-4" />
            Détecteur d'Anomalies
          </TabsTrigger>
        </TabsList>

        <TabsContent value="strategy" className="space-y-4">
          <StrategicAdvisor />
        </TabsContent>

        <TabsContent value="bi" className="space-y-4">
          <BIDashboard />
        </TabsContent>

        <TabsContent value="anomalies" className="space-y-4">
          <AnomalyDetector />
        </TabsContent>
      </Tabs>
    </div>
  );
}
