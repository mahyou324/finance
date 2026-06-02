'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Save } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { SUPPORTED_CURRENCIES, CURRENCY_CONFIG, getExchangeRates, setExchangeRate, formatCurrency } from '@/lib/currency';

export function CurrencySettings() {
  const [rates, setRates] = useState<Record<string, number>>({});
  const [editingRates, setEditingRates] = useState<Record<string, string>>({});
  const { toast } = useToast();

  useEffect(() => {
    const r = getExchangeRates();
    setRates(r);
    const editable: Record<string, string> = {};
    for (const [k, v] of Object.entries(r)) {
      editable[k] = String(v);
    }
    setEditingRates(editable);
  }, []);

  const handleSave = (currency: string) => {
    const rate = parseFloat(editingRates[currency]);
    if (isNaN(rate) || rate <= 0) {
      toast({ title: 'Erreur', description: 'Taux de change invalide.', variant: 'destructive' });
      return;
    }
    setExchangeRate(currency, rate);
    setRates(prev => ({ ...prev, [currency]: rate }));
    toast({ title: 'Succès', description: `Taux ${currency} mis à jour.` });
  };

  const nonDZD = SUPPORTED_CURRENCIES.filter(c => c !== 'DZD');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Taux de change</CardTitle>
        <CardDescription>
          Gérez les taux de change par rapport au Dinar Algérien (DZD). Utilisés pour les factures et rapports multi-devises.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Devise</TableHead>
              <TableHead>Nom</TableHead>
              <TableHead className="text-right">1 unité = DZD</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {nonDZD.map(currency => (
              <TableRow key={currency}>
                <TableCell className="font-mono font-semibold">{currency}</TableCell>
                <TableCell>{CURRENCY_CONFIG[currency].name}</TableCell>
                <TableCell className="text-right">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    className="w-28 ml-auto text-right font-mono"
                    value={editingRates[currency] ?? ''}
                    onChange={e => setEditingRates(prev => ({ ...prev, [currency]: e.target.value }))}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" onClick={() => handleSave(currency)}>
                    <Save className="mr-1 h-3 w-3" />
                    Enregistrer
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="mt-4 p-3 bg-muted/50 rounded-md text-sm text-muted-foreground">
          <strong>Exemple :</strong> Si 1 EUR = 145 DZD, saisissez <strong>145</strong>. Les factures en EUR seront converties automatiquement pour les rapports.
        </div>
      </CardContent>
    </Card>
  );
}
