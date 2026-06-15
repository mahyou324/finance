'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Journal } from '@/components/comptabilite/journal';
import { GrandLivre } from '@/components/comptabilite/grand-livre';
import { BalanceComptable } from '@/components/comptabilite/balance-comptable';
import { ChartOfAccounts } from '@/components/comptabilite/chart-of-accounts';
import { BilanCPC, ExerciceComptable } from '@/components/comptabilite/bilan-cpc';
import { LettrageComptable } from '@/components/comptabilite/lettrage-comptable';
import { RapprochementBancaire } from '@/components/comptabilite/rapprochement-bancaire';
import { FileDigit, Book, Scale, FileSpreadsheet, Calendar, NotebookTabs, Link2, Banknote } from 'lucide-react';

export default function ComptabilitePage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">Comptabilité</h1>
        <p className="text-sm text-muted-foreground mt-1">Journal, Grand Livre, Balance, Bilan, CPC et Lettrage</p>
      </div>

      <Tabs defaultValue="journal">
        <TabsList className="flex w-full flex-wrap gap-1">
          <TabsTrigger value="journal"><FileDigit className="mr-2 h-4 w-4" />Journal</TabsTrigger>
          <TabsTrigger value="grand-livre"><Book className="mr-2 h-4 w-4" />Grand Livre</TabsTrigger>
          <TabsTrigger value="balance"><Scale className="mr-2 h-4 w-4" />Balance</TabsTrigger>
          <TabsTrigger value="bilan-cpc"><FileSpreadsheet className="mr-2 h-4 w-4" />Bilan / CPC</TabsTrigger>
          <TabsTrigger value="lettrage"><Link2 className="mr-2 h-4 w-4" />Lettrage</TabsTrigger>
          <TabsTrigger value="rapprochement"><Banknote className="mr-2 h-4 w-4" />Rapprochement</TabsTrigger>
          <TabsTrigger value="exercice"><Calendar className="mr-2 h-4 w-4" />Exercices</TabsTrigger>
          <TabsTrigger value="plan-comptable"><NotebookTabs className="mr-2 h-4 w-4" />Plan Comptable</TabsTrigger>
        </TabsList>
        <TabsContent value="journal"><Journal /></TabsContent>
        <TabsContent value="grand-livre"><GrandLivre /></TabsContent>
        <TabsContent value="balance"><BalanceComptable /></TabsContent>
        <TabsContent value="bilan-cpc"><BilanCPC /></TabsContent>
        <TabsContent value="lettrage"><LettrageComptable /></TabsContent>
        <TabsContent value="rapprochement"><RapprochementBancaire /></TabsContent>
        <TabsContent value="exercice"><ExerciceComptable /></TabsContent>
        <TabsContent value="plan-comptable"><ChartOfAccounts /></TabsContent>
      </Tabs>
    </div>
  );
}
