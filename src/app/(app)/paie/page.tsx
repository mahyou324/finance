'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PayrollCalculator } from '@/components/paie/payroll-calculator';
import { PayslipGenerator } from '@/components/paie/payslip-generator';
import { Calculator, FileText } from 'lucide-react';

export default function PaiePage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">Gestion de la Paie</h1>
        <p className="text-sm text-muted-foreground mt-1">Calcul des salaires, génération des bulletins conformes à la réglementation algérienne</p>
      </div>

      <Tabs defaultValue="calculator">
        <TabsList className="grid w-full grid-cols-2 max-w-sm">
          <TabsTrigger value="calculator"><Calculator className="mr-2 h-4 w-4" />Calculatrice</TabsTrigger>
          <TabsTrigger value="generator"><FileText className="mr-2 h-4 w-4" />Bulletins</TabsTrigger>
        </TabsList>
        <TabsContent value="calculator"><PayrollCalculator /></TabsContent>
        <TabsContent value="generator"><PayslipGenerator /></TabsContent>
      </Tabs>
    </div>
  );
}