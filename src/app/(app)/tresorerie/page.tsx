'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BankReconciliation } from '@/components/tresorerie/bank-reconciliation';
import { CashflowChart } from '@/components/tresorerie/cashflow-chart';
import { BankAccounts } from '@/components/tresorerie/bank-accounts';
import { Wallet, ArrowLeftRight, Building, Download } from 'lucide-react';
import { exportToExcelSimple } from '@/lib/export-utils';
import { localDatabase } from '@/lib/database';

function fm(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }

export default function TresoreriePage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAccounts(localDatabase.getTable('bank_accounts'));
    setLoading(false);
    const handler = () => setAccounts(localDatabase.getTable('bank_accounts'));
    window.addEventListener('forsa-db-changed', handler);
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, []);

  const totalBalance = useMemo(() => accounts.reduce((s: number, a: any) => s + (a.balance || 0), 0), [accounts]);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="flex flex-col items-center gap-2"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /><p className="text-xs text-muted-foreground">Chargement...</p></div></div>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline">Trésorerie</h1>
          <p className="text-sm text-muted-foreground mt-1">{accounts.length} compte(s) bancaire(s)</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => exportToExcelSimple(accounts, 'tresorerie')} className="h-9" aria-label="Exporter la trésorerie">
          <Download className="mr-2 h-4 w-4" /> Exporter
        </Button>
      </div>

      <Card><CardContent className="p-4 flex items-center gap-3"><Wallet className="h-5 w-5 text-primary" /><div><p className="text-xs text-muted-foreground">Solde total</p><p className="text-xl font-bold">{fm(totalBalance)}</p></div></CardContent></Card>
      <CashflowChart />

      <Tabs defaultValue="reconciliation">
        <TabsList className="grid w-full grid-cols-2 max-w-sm">
          <TabsTrigger value="reconciliation"><ArrowLeftRight className="mr-2 h-4 w-4" />Rapprochement</TabsTrigger>
          <TabsTrigger value="accounts"><Building className="mr-2 h-4 w-4" />Comptes Bancaires</TabsTrigger>
        </TabsList>
        <TabsContent value="reconciliation"><BankReconciliation /></TabsContent>
        <TabsContent value="accounts"><BankAccounts /></TabsContent>
      </Tabs>
    </div>
  );
}