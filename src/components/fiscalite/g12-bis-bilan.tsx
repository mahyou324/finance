'use client';

import { useState } from 'react';
import { calculateG12Bis, type G12BisResult } from '@/lib/g12-bis-calculations';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Loader2, FileText, Brain, Printer, Download, BarChart3, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { analyzeBalanceSheetWithAI } from '@/lib/forza-ai';

const YEARS = [2024, 2025, 2026, 2027, 2028];

function fm(v: number) { return new Intl.NumberFormat('fr-DZ').format(v); }
function fmc(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }

export function G12BisBilan() {
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [result, setResult] = useState<G12BisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const { toast } = useToast();

  const handleCalculate = () => {
    setLoading(true);
    setResult(null);
    setAiAnalysis(null);
    try {
      const res = calculateG12Bis({ year: parseInt(year) });
      setResult(res);
      toast({ title: 'Bilan G12 bis calculé', description: `Exercice ${year}` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleAIAnalysis = async () => {
    if (!result) return;
    setAiLoading(true);
    setAiAnalysis(null);
    try {
      const resp = await analyzeBalanceSheetWithAI(result);
      if (resp.success && resp.response) {
        setAiAnalysis(resp.response);
      } else {
        setAiAnalysis('⚠️ Analyse locale uniquement. Forza AI n\'est pas connecté.\n\n' +
          `Ratio d'endettement: ${(result.ratios.ratioEndettement * 100).toFixed(1)}%\n` +
          `Autonomie financière: ${(result.ratios.ratioAutonomieFinanciere * 100).toFixed(1)}%\n` +
          `Fonds de roulement: ${fmc(result.ratios.fondsRoulement)}\n` +
          `Résultat net: ${fmc(result.compteResultat.resultatNet)}\n\n` +
          (result.compteResultat.resultatNet < 0
            ? '🔴 L\'entreprise est en perte. Actions correctives nécessaires.'
            : result.ratios.ratioEndettement > 0.5
              ? '🟡 Endettement élevé. Surveiller la trésorerie.'
              : '✅ Situation financière saine. Continuer la gestion actuelle.'));
      }
    } catch {
      setAiAnalysis('Erreur lors de l\'analyse IA.');
    } finally {
      setAiLoading(false);
    }
  };

  const healthColor = result
    ? result.compteResultat.resultatNet > 0 && result.ratios.ratioEndettement < 0.5
      ? 'text-green-600'
      : result.compteResultat.resultatNet > 0
        ? 'text-amber-600'
        : 'text-red-600'
    : '';

  return (
    <div className="space-y-6">
      <Card className="border-primary/10 no-print">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <BarChart3 className="h-5 w-5 text-primary" />
            Bilan G12 bis — Liasse Fiscale Annuelle
          </CardTitle>
          <CardDescription>Bilan conforme DGI algérienne — Actif, Passif et Compte de Résultat</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end mb-4">
            <div className="w-36">
              <label className="text-xs font-medium mb-1 block">Exercice</label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {YEARS.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleCalculate} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileText className="h-4 w-4 mr-2" />}
              Calculer le bilan
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && (
        <>
          <Card className="border-primary/10">
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle className="text-lg font-bold">{result.entreprise.raisonSociale}</CardTitle>
                <CardDescription>
                  {result.entreprise.formeJuridique} — NIF: {result.entreprise.nif} | RC: {result.entreprise.rc}
                </CardDescription>
                <p className="text-xs text-muted-foreground mt-1">{result.entreprise.adresse}</p>
              </div>
              <div className="text-right">
                <Badge variant="outline" className="text-sm px-3 py-1">Exercice {result.exercice}</Badge>
                <p className="text-xs text-muted-foreground mt-1">Arrêté au {result.dateEtablissement}</p>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="bg-muted/30 p-3 text-center">
                  <p className={`text-xl font-bold ${healthColor}`}>{fmc(result.compteResultat.resultatNet)}</p>
                  <p className="text-xs text-muted-foreground">Résultat Net</p>
                </Card>
                <Card className="bg-muted/30 p-3 text-center">
                  <p className="text-xl font-bold text-blue-600">{fmc(result.compteResultat.chiffreAffaires)}</p>
                  <p className="text-xs text-muted-foreground">Chiffre d'Affaires</p>
                </Card>
                <Card className="bg-muted/30 p-3 text-center">
                  <p className="text-xl font-bold text-purple-600">{fmc(result.ratios.fondsRoulement)}</p>
                  <p className="text-xs text-muted-foreground">Fonds de Roulement</p>
                </Card>
                <Card className="bg-muted/30 p-3 text-center">
                  <p className={`text-xl font-bold ${result.ratios.ratioEndettement > 0.5 ? 'text-red-600' : 'text-green-600'}`}>
                    {(result.ratios.ratioEndettement * 100).toFixed(1)}%
                  </p>
                  <p className="text-xs text-muted-foreground">Ratio d'Endettement</p>
                </Card>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-bold text-sm mb-2 text-blue-700 flex items-center gap-1"><BarChart3 className="h-4 w-4" /> ACTIF</h3>
                  <Table>
                    <TableHeader><TableRow><TableHead>Rubrique</TableHead><TableHead className="text-right">Montant (DZD)</TableHead></TableRow></TableHeader>
                    <TableBody>
                      <TableRow className="font-medium bg-muted/20"><TableCell>Immobilisations</TableCell><TableCell className="text-right">{fm(result.actif.totalImmobilisations)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Incorporelles</TableCell><TableCell className="text-right">{fm(result.actif.immobilisationsIncorporelles)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Corporelles</TableCell><TableCell className="text-right">{fm(result.actif.immobilisationsCorporelles)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Financières</TableCell><TableCell className="text-right">{fm(result.actif.immobilisationsFinancieres)}</TableCell></TableRow>
                      <TableRow className="font-medium bg-muted/20"><TableCell>Actif Circulant</TableCell><TableCell className="text-right">{fm(result.actif.totalActifCirculant)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Stocks</TableCell><TableCell className="text-right">{fm(result.actif.stocks)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Créances Clients</TableCell><TableCell className="text-right">{fm(result.actif.creancesClients)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Trésorerie</TableCell><TableCell className="text-right">{fm(result.actif.tresorerie)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Autres actifs</TableCell><TableCell className="text-right">{fm(result.actif.autresActifs)}</TableCell></TableRow>
                    </TableBody>
                    <TableFooter>
                      <TableRow className="font-bold"><TableCell>TOTAL ACTIF</TableCell><TableCell className="text-right text-primary">{fm(result.actif.totalGeneralActif)}</TableCell></TableRow>
                    </TableFooter>
                  </Table>
                </div>

                <div>
                  <h3 className="font-bold text-sm mb-2 text-green-700 flex items-center gap-1"><FileText className="h-4 w-4" /> PASSIF</h3>
                  <Table>
                    <TableHeader><TableRow><TableHead>Rubrique</TableHead><TableHead className="text-right">Montant (DZD)</TableHead></TableRow></TableHeader>
                    <TableBody>
                      <TableRow className="font-medium bg-muted/20"><TableCell>Capitaux Propres</TableCell><TableCell className="text-right">{fm(result.passif.totalCapitauxPropres)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Capital Social</TableCell><TableCell className="text-right">{fm(result.passif.capitalSocial)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Réserves</TableCell><TableCell className="text-right">{fm(result.passif.reserves)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Résultat de l'exercice</TableCell><TableCell className="text-right">{fm(result.passif.resultatExercice)}</TableCell></TableRow>
                      <TableRow className="font-medium bg-muted/20"><TableCell>Passif Circulant</TableCell><TableCell className="text-right">{fm(result.passif.totalPassifCirculant)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Dettes Fournisseurs</TableCell><TableCell className="text-right">{fm(result.passif.dettesFournisseurs)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Emprunts</TableCell><TableCell className="text-right">{fm(result.passif.emprunts)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Provisions</TableCell><TableCell className="text-right">{fm(result.passif.provisions)}</TableCell></TableRow>
                      <TableRow><TableCell className="pl-6">Autres dettes</TableCell><TableCell className="text-right">{fm(result.passif.autresDettes)}</TableCell></TableRow>
                    </TableBody>
                    <TableFooter>
                      <TableRow className="font-bold"><TableCell>TOTAL PASSIF</TableCell><TableCell className="text-right text-primary">{fm(result.passif.totalGeneralPassif)}</TableCell></TableRow>
                    </TableFooter>
                  </Table>
                </div>
              </div>

              <Separator />

              <div>
                <h3 className="font-bold text-sm mb-2 text-amber-700 flex items-center gap-1"><BarChart3 className="h-4 w-4" /> COMPTE DE RÉSULTAT</h3>
                <Table>
                  <TableHeader><TableRow><TableHead>Rubrique</TableHead><TableHead className="text-right">Montant (DZD)</TableHead></TableRow></TableHeader>
                  <TableBody>
                    <TableRow><TableCell>Chiffre d'affaires</TableCell><TableCell className="text-right">{fm(result.compteResultat.chiffreAffaires)}</TableCell></TableRow>
                    <TableRow><TableCell>Achats et charges</TableCell><TableCell className="text-right">({fm(result.compteResultat.achatsEtCharges)})</TableCell></TableRow>
                    <TableRow><TableCell>Charges de personnel</TableCell><TableCell className="text-right">({fm(result.compteResultat.chargesPersonnel)})</TableCell></TableRow>
                    <TableRow><TableCell>Dotations aux amortissements</TableCell><TableCell className="text-right">({fm(result.compteResultat.dotationsAmortissements)})</TableCell></TableRow>
                    <TableRow><TableCell>Autres charges</TableCell><TableCell className="text-right">({fm(result.compteResultat.autresCharges)})</TableCell></TableRow>
                    <TableRow className="font-medium"><TableCell>Total charges</TableCell><TableCell className="text-right">({fm(result.compteResultat.totalCharges)})</TableCell></TableRow>
                    <TableRow className="border-b-0"><TableCell colSpan={2} className="p-0"><div className="h-px bg-border my-1" /></TableCell></TableRow>
                    <TableRow className="font-semibold"><TableCell>Résultat avant impôts</TableCell><TableCell className="text-right">{fm(result.compteResultat.resultatAvantImpots)}</TableCell></TableRow>
                    <TableRow><TableCell>IBS ({(result.compteResultat.ibsTaux * 100).toFixed(0)}%)</TableCell><TableCell className="text-right">({fm(result.compteResultat.ibsCalcule)})</TableCell></TableRow>
                  </TableBody>
                  <TableFooter>
                    <TableRow className="font-bold text-lg">
                      <TableCell>RÉSULTAT NET</TableCell>
                      <TableCell className={`text-right ${result.compteResultat.resultatNet >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {fm(result.compteResultat.resultatNet)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>

              <Separator />

              <div>
                <h3 className="font-bold text-sm mb-2 flex items-center gap-1"><BarChart3 className="h-4 w-4" /> Ratios Financiers</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg bg-muted/30 text-center">
                    <p className={`text-lg font-bold ${result.ratios.fondsRoulement >= 0 ? 'text-green-600' : 'text-red-600'}`}>{fmc(result.ratios.fondsRoulement)}</p>
                    <p className="text-xs text-muted-foreground">Fonds de Roulement</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/30 text-center">
                    <p className={`text-lg font-bold ${result.ratios.besoinFondsRoulement >= 0 ? 'text-amber-600' : 'text-green-600'}`}>{fmc(result.ratios.besoinFondsRoulement)}</p>
                    <p className="text-xs text-muted-foreground">BFR</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/30 text-center">
                    <p className={`text-lg font-bold ${result.ratios.tresorerieNette >= 0 ? 'text-green-600' : 'text-red-600'}`}>{fmc(result.ratios.tresorerieNette)}</p>
                    <p className="text-xs text-muted-foreground">Trésorerie Nette</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/30 text-center">
                    <p className={`text-lg font-bold ${result.ratios.ratioAutonomieFinanciere >= 0.2 ? 'text-green-600' : 'text-red-600'}`}>
                      {(result.ratios.ratioAutonomieFinanciere * 100).toFixed(1)}%
                    </p>
                    <p className="text-xs text-muted-foreground">Autonomie Financière</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2 justify-between items-center no-print">
            <Button variant="outline" onClick={handleAIAnalysis} disabled={aiLoading}>
              {aiLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Brain className="h-4 w-4 mr-2" />}
              Analyser avec Forza AI
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-2" /> Imprimer
              </Button>
            </div>
          </div>

          {aiAnalysis && (
            <Card className="border-primary/20 bg-primary/5 no-print">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Brain className="h-4 w-4 text-primary" />
                  Analyse Forza AI
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm whitespace-pre-wrap font-mono text-muted-foreground">{aiAnalysis}</div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
