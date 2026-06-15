'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { InvoiceList } from '@/components/facturation/invoice-list';
import { RelancesClients } from '@/components/facturation/relances-clients';
import { FileText, Bell } from 'lucide-react';

export default function FacturationPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold font-headline">Facturation</h1>
        <p className="text-sm text-muted-foreground mt-1">Gérez vos factures et relances clients</p>
      </div>
      <Tabs defaultValue="factures">
        <TabsList>
          <TabsTrigger value="factures"><FileText className="mr-2 h-4 w-4" />Factures</TabsTrigger>
          <TabsTrigger value="relances"><Bell className="mr-2 h-4 w-4" />Relances</TabsTrigger>
        </TabsList>
        <TabsContent value="factures"><InvoiceList /></TabsContent>
        <TabsContent value="relances"><RelancesClients /></TabsContent>
      </Tabs>
    </div>
  );
}
