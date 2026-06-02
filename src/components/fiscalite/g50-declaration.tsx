'use client';

import { useState, useEffect } from 'react';
import { calculateG50, type G50Result } from '@/lib/g50-calculations';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, FileText, Printer, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import QRCode from 'qrcode';

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

export function G50Declaration() {
  const [month, setMonth] = useState(new Date().getMonth().toString());
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [result, setResult] = useState<G50Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [qrUri, setQrUri] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    if (!result) { setQrUri(''); return; }
    QRCode.toDataURL(`G50-${result.period}-${result.companyInfo.nif}`, { width: 80, margin: 1 }).then(setQrUri).catch(() => {});
  }, [result]);

  const handleCalculate = () => {
    setLoading(true);
    setResult(null);
    try {
      const res = calculateG50({ year: parseInt(year), month: parseInt(month) + 1 });
      setResult(res);
      toast({ title: 'G50 Calculé', description: `Total à payer: ${res.totalG50.toLocaleString()} DZD` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <FileText className="h-5 w-5 text-primary" />
            Déclaration G50 — TAP / TVA / IRG / IBS
          </CardTitle>
          <CardDescription>Calcul automatique à partir de vos factures et données de paie</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 mb-6">
            <div className="w-48">
              <label className="text-xs font-medium mb-1 block">Mois</label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => <SelectItem key={i} value={i.toString()}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="w-36">
              <label className="text-xs font-medium mb-1 block">Année</label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2024, 2025, 2026, 2027].map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={handleCalculate} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileText className="h-4 w-4 mr-2" />}
                Calculer le G50
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {result && (
        <>
          <Card className="border-primary/10">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold">{result.companyInfo.name}</CardTitle>
                <CardDescription>NIF: {result.companyInfo.nif} | RC: {result.companyInfo.rc}</CardDescription>
                <p className="text-xs text-muted-foreground mt-1">{result.companyInfo.address}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold">Période: {result.period}</p>
                <p className="text-xs text-muted-foreground">Activité: {result.companyInfo.activity}</p>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
                <Card className="bg-muted/30 p-4 text-center"><p className="text-2xl font-bold text-blue-600">{result.caImposable.toLocaleString()}</p><p className="text-xs text-muted-foreground">CA Imposable (DZD)</p></Card>
                <Card className="bg-muted/30 p-4 text-center"><p className="text-2xl font-bold text-green-600">{result.tvaCollectee.toLocaleString()}</p><p className="text-xs text-muted-foreground">TVA Collectée (DZD)</p></Card>
                <Card className="bg-muted/30 p-4 text-center"><p className="text-2xl font-bold text-orange-600">{result.tvaAPayer.toLocaleString()}</p><p className="text-xs text-muted-foreground">TVA à Payer (DZD)</p></Card>
                <Card className="bg-muted/30 p-4 text-center"><p className="text-2xl font-bold text-red-600">{result.totalG50.toLocaleString()}</p><p className="text-xs text-muted-foreground">Total G50 (DZD)</p></Card>
              </div>

              <Table>
                <TableHeader>
                  <TableRow><TableHead>Rubrique</TableHead><TableHead className="text-right">Montant (DZD)</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell>Chiffre d'affaires imposable</TableCell><TableCell className="text-right font-mono">{result.caImposable.toLocaleString()}</TableCell></TableRow>
                  {result.caExonere > 0 && <TableRow><TableCell>Chiffre d'affaires exonéré</TableCell><TableCell className="text-right font-mono">{result.caExonere.toLocaleString()}</TableCell></TableRow>}
                  <TableRow><TableCell>TVA collectée</TableCell><TableCell className="text-right font-mono">{result.tvaCollectee.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>TVA déductible (8% estimé)</TableCell><TableCell className="text-right font-mono">{result.tvaDeductible.toLocaleString()}</TableCell></TableRow>
                  <TableRow className="font-semibold"><TableCell>TVA à payer</TableCell><TableCell className="text-right font-mono text-orange-600">{result.tvaAPayer.toLocaleString()}</TableCell></TableRow>
                  {result.creditTva > 0 && <TableRow><TableCell>Crédit de TVA</TableCell><TableCell className="text-right font-mono text-green-600">{result.creditTva.toLocaleString()}</TableCell></TableRow>}
                  <TableRow><TableCell>TAP (1.5%)</TableCell><TableCell className="text-right font-mono">{result.tap.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>IRG sur salaires</TableCell><TableCell className="text-right font-mono">{result.irgSalaires.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>IBS (acompte 50%)</TableCell><TableCell className="text-right font-mono">{result.ibs.toLocaleString()}</TableCell></TableRow>
                </TableBody>
                <TableFooter>
                  <TableRow className="font-bold text-lg">
                    <TableCell>Total G50 à payer</TableCell>
                    <TableCell className="text-right font-mono text-primary">{result.totalG50.toLocaleString()} DZD</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>

              <Separator className="my-4" />

              <div>
                <h4 className="text-sm font-semibold mb-2">Détail des factures ({result.details.invoices.length})</h4>
                <div className="max-h-48 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow><TableHead>Réf.</TableHead><TableHead>Client</TableHead><TableHead className="text-right">HT</TableHead><TableHead className="text-right">TVA</TableHead><TableHead className="text-right">TTC</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.details.invoices.map((inv, i) => (
                        <TableRow key={i}><TableCell className="text-xs">{inv.ref}</TableCell><TableCell className="text-xs">{inv.client}</TableCell><TableCell className="text-right text-xs font-mono">{inv.ht.toLocaleString()}</TableCell><TableCell className="text-right text-xs font-mono">{inv.tva.toLocaleString()}</TableCell><TableCell className="text-right text-xs font-mono">{inv.ttc.toLocaleString()}</TableCell></TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2 justify-end items-center">
            {qrUri && <img src={qrUri} alt="QR" width={60} height={60} style={{ imageRendering: 'pixelated' }} className="hidden print:block" />}
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-2" /> Imprimer
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
