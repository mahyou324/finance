'use client';

import { useState } from 'react';
import { calculateIBS, saveIBSDeclaration, type IBSResult } from '@/lib/ibs-calculations';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, FileText, Printer, Brain, Save, Landmark } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';

export function IBSDeclaration() {
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [regime, setRegime] = useState('normal');
  const [result, setResult] = useState<IBSResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiVerification, setAiVerification] = useState<string | null>(null);
  const { toast } = useToast();

  const handleCalculate = () => {
    setLoading(true);
    setResult(null);
    try {
      const res = calculateIBS({ year: parseInt(year), regime: regime as any });
      setResult(res);
      toast({ title: 'IBS Calculé', description: `IBS dû: ${res.ibsDu.toLocaleString()} DZD` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (!result) return;
    try {
      saveIBSDeclaration(result);
      toast({ title: 'Déclaration sauvegardée', description: `IBS ${result.exercice} enregistré` });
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
      if (result.resultatImposable > 0 && result.ibsDu === 0) checks.push('⚠️ IBS nul malgré un résultat imposable positif');
      if (result.fraisPersonnel > result.chiffreAffaires * 0.7) checks.push('⚠️ Frais de personnel anormalement élevés (>70% CA)');
      if (result.totalCharges > result.chiffreAffaires * 0.95) checks.push('⚠️ Charges totales > 95% du CA — risque de déficit');
      if (result.resultatAvantImpots > 0 && result.resultatAvantImpots < result.chiffreAffaires * 0.01) checks.push('⚠️ Marge nette < 1% — vérifier la rentabilité');
      const tauxEffectif = result.chiffreAffaires > 0 ? (result.ibsDu / result.chiffreAffaires * 100).toFixed(2) : '0';
      checks.push(`Taux d\'imposition effectif: ${tauxEffectif}%`);
      setAiVerification(checks.length > 0 ? checks.join('\n') : '✅ Cohérence vérifiée');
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
            <Landmark className="h-5 w-5 text-primary" />
            Déclaration IBS — Impôt sur les Bénéfices des Sociétés
          </CardTitle>
          <CardDescription>Calcul annuel de l'IBS avec acomptes provisionnels</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 mb-6">
            <div className="w-36">
              <label className="text-xs font-medium mb-1 block">Exercice</label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2024, 2025, 2026, 2027].map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <label className="text-xs font-medium mb-1 block">Régime</label>
              <Select value={regime} onValueChange={setRegime}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal (26%)</SelectItem>
                  <SelectItem value="reduit">Réduit (19%)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={handleCalculate} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileText className="h-4 w-4 mr-2" />}
                Calculer l'IBS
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
                <CardDescription>NIF: {result.companyInfo.nif} | RC: {result.companyInfo.rc} | {result.companyInfo.formeJuridique}</CardDescription>
                <p className="text-xs text-muted-foreground mt-1">{result.companyInfo.address}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold">Exercice: {result.exercice}</p>
                <Badge variant="outline">{result.companyInfo.regimeFiscal}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
                <Card className="bg-muted/30 p-4 text-center">
                  <p className="text-2xl font-bold text-blue-600">{result.chiffreAffaires.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Chiffre d'affaires (DZD)</p>
                </Card>
                <Card className="bg-muted/30 p-4 text-center">
                  <p className="text-2xl font-bold text-orange-600">{result.totalCharges.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Total charges (DZD)</p>
                </Card>
                <Card className="bg-muted/30 p-4 text-center">
                  <p className="text-2xl font-bold text-green-600">{result.resultatAvantImpots.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Résultat avant impôt (DZD)</p>
                </Card>
                <Card className="bg-muted/30 p-4 text-center">
                  <p className="text-2xl font-bold text-red-600">{result.ibsDu.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">IBS dû (DZD)</p>
                </Card>
              </div>

              <Table>
                <TableHeader>
                  <TableRow><TableHead>Rubrique</TableHead><TableHead className="text-right">Montant (DZD)</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell>Chiffre d'affaires</TableCell><TableCell className="text-right font-mono">{result.chiffreAffaires.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>Achats</TableCell><TableCell className="text-right font-mono text-destructive">-{result.achats.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>Frais de personnel</TableCell><TableCell className="text-right font-mono text-destructive">-{result.fraisPersonnel.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>Dotations aux amortissements</TableCell><TableCell className="text-right font-mono text-destructive">-{result.dotationsAmortissements.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>Autres charges</TableCell><TableCell className="text-right font-mono text-destructive">-{result.autresCharges.toLocaleString()}</TableCell></TableRow>
                  <TableRow className="font-semibold"><TableCell>Total charges</TableCell><TableCell className="text-right font-mono">{result.totalCharges.toLocaleString()}</TableCell></TableRow>
                  <TableRow className="font-semibold border-t-2"><TableCell>Résultat avant impôt</TableCell><TableCell className="text-right font-mono text-blue-600">{result.resultatAvantImpots.toLocaleString()}</TableCell></TableRow>
                  {result.abattement > 0 && <TableRow><TableCell>Abattement ({result.regime})</TableCell><TableCell className="text-right font-mono text-green-600">-{result.abattement.toLocaleString()}</TableCell></TableRow>}
                  <TableRow className="font-bold"><TableCell>Résultat imposable</TableCell><TableCell className="text-right font-mono">{result.resultatImposable.toLocaleString()}</TableCell></TableRow>
                  <TableRow><TableCell>Taux IBS</TableCell><TableCell className="text-right font-mono">{(result.tauxIBS * 100).toFixed(0)}%</TableCell></TableRow>
                  <TableRow className="border-t-2 text-lg"><TableCell className="font-bold">IBS dû</TableCell><TableCell className="text-right font-mono font-bold text-red-600">{result.ibsDu.toLocaleString()} DZD</TableCell></TableRow>
                </TableBody>
              </Table>

              <Separator className="my-4" />

              <h4 className="text-sm font-semibold mb-2">Acomptes provisionnels</h4>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>N°</TableHead><TableHead>Échéance</TableHead><TableHead className="text-right">Montant</TableHead><TableHead>Statut</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {result.acomptes.map((a, i) => (
                    <TableRow key={i}>
                      <TableCell>Acompte {a.numero}</TableCell>
                      <TableCell>{a.echeance}</TableCell>
                      <TableCell className="text-right font-mono">{a.montant.toLocaleString()}</TableCell>
                      <TableCell><Badge variant={a.paye ? 'default' : 'outline'}>{a.paye ? 'Payé' : 'À payer'}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={2}>Total acomptes</TableCell>
                    <TableCell className="text-right font-mono">{result.totalAcomptes.toLocaleString()}</TableCell>
                    <TableCell><Badge variant="secondary">Solde: {result.soldeIBS.toLocaleString()} DZD</Badge></TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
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
                  Analyse IBS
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
