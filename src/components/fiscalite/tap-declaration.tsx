'use client';

import { useState } from 'react';
import { calculateTAP, saveTAPDeclaration, type TAPResult } from '@/lib/tap-calculations';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, FileText, Printer, Brain, Save, Receipt } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

export function TAPDeclaration() {
  const [month, setMonth] = useState(new Date().getMonth().toString());
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [result, setResult] = useState<TAPResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiVerification, setAiVerification] = useState<string | null>(null);
  const { toast } = useToast();

  const handleCalculate = () => {
    setLoading(true);
    setResult(null);
    try {
      const res = calculateTAP({ year: parseInt(year), month: parseInt(month) + 1 });
      setResult(res);
      toast({ title: 'TAP Calculée', description: `TAP due: ${res.tapDue.toLocaleString()} DZD` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (!result) return;
    try {
      saveTAPDeclaration(result);
      toast({ title: 'Déclaration sauvegardée', description: `TAP ${result.period} enregistrée` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    }
  };

  const handleAIVerify = async () => {
    if (!result) return;
    setAiLoading(true);
    setAiVerification(null);
    try {
      const checks: string[] = [];
      const tauxCalcule = result.chiffreAffaires > 0 ? (result.tapDue / result.chiffreAffaires * 100).toFixed(2) : '0';
      checks.push(`Taux effectif TAP: ${tauxCalcule}% (attendu: ${(result.tauxTAP * 100).toFixed(1)}%)`);
      if (result.penalite > 0) checks.push(`⚠️ Pénalités de retard: ${result.penalite.toLocaleString()} DZD`);
      setAiVerification(checks.join('\n'));
    } catch {
      setAiVerification('⚠️ Vérification locale uniquement');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/10 no-print">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <Receipt className="h-5 w-5 text-primary" />
            Déclaration TAP — Taxe sur l'Activité Professionnelle
          </CardTitle>
          <CardDescription>Taxe mensuelle de 1.5% sur le chiffre d'affaires (abattement 10%)</CardDescription>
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
                Calculer la TAP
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
                <Badge variant="outline">Échéance: {result.echeance}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3 mb-6">
                <Card className="bg-muted/30 p-4 text-center">
                  <p className="text-2xl font-bold text-blue-600">{result.chiffreAffaires.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">CA du mois (DZD)</p>
                </Card>
                <Card className="bg-muted/30 p-4 text-center">
                  <p className="text-2xl font-bold text-orange-600">{result.baseImposable.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Base imposable après abattement 10%</p>
                </Card>
                <Card className="bg-muted/30 p-4 text-center">
                  <p className="text-2xl font-bold text-red-600">{result.totalAPayer.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Total à payer (DZD)</p>
                </Card>
              </div>

              <Table>
                <TableHeader>
                  <TableRow><TableHead>Rubrique</TableHead><TableHead className="text-right">Montant (DZD)</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell>Chiffre d'affaires du mois</TableCell><TableCell className="text-right font-mono">{result.chiffreAffaires.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>Abattement 10%</TableCell><TableCell className="text-right font-mono text-green-600">-{result.abattement.toLocaleString()}</TableCell></TableRow>
                  <TableRow className="font-semibold"><TableCell>Base imposable</TableCell><TableCell className="text-right font-mono">{result.baseImposable.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>Taux TAP ({(result.tauxTAP * 100).toFixed(1)}%)</TableCell><TableCell className="text-right font-mono">{result.tapDue.toLocaleString()}</TableCell></TableRow>
                  {result.penalite > 0 && <TableRow><TableCell>Pénalités</TableCell><TableCell className="text-right font-mono text-red-600">{result.penalite.toLocaleString()}</TableCell></TableRow>}
                </TableBody>
                <TableFooter>
                  <TableRow className="font-bold text-lg">
                    <TableCell>TAP à payer</TableCell>
                    <TableCell className="text-right font-mono text-primary">{result.totalAPayer.toLocaleString()} DZD</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>

              <Separator className="my-4" />

              <div>
                <h4 className="text-sm font-semibold mb-2">Factures du mois ({result.details.invoices.length})</h4>
                <div className="max-h-32 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow><TableHead>Réf.</TableHead><TableHead>Client</TableHead><TableHead className="text-right">HT</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.details.invoices.map((inv, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs">{inv.ref}</TableCell>
                          <TableCell className="text-xs">{inv.client}</TableCell>
                          <TableCell className="text-right text-xs font-mono">{inv.ht.toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2 justify-between items-center no-print">
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleAIVerify} disabled={aiLoading}>
                {aiLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Brain className="h-4 w-4 mr-2" />}
                Vérifier
              </Button>
              <Button variant="outline" onClick={handleSave}>
                <Save className="h-4 w-4 mr-2" /> Sauvegarder
              </Button>
            </div>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-2" /> Imprimer
            </Button>
          </div>

          {aiVerification && (
            <Card className="border-primary/20 bg-primary/5 mt-4 no-print">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Brain className="h-4 w-4 text-primary" />
                  Analyse TAP
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm whitespace-pre-wrap font-mono text-muted-foreground">{aiVerification}</div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
