'use client';

import { useState, useEffect } from 'react';
import { calculateDAS, generateDASFile, generateEtat9421Lines, type DASResult } from '@/lib/das-calculations';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, FileText, Download, Printer } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import QRCode from 'qrcode';

export function DasDeclaration() {
  const [year, setYear] = useState((new Date().getFullYear() - 1).toString());
  const [result, setResult] = useState<DASResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [qrUri, setQrUri] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    if (!result) { setQrUri(''); return; }
    QRCode.toDataURL(`DAS-${result.year}-${result.companyInfo.nif}`, { width: 80, margin: 1 }).then(setQrUri).catch(() => {});
  }, [result]);

  const handleCalculate = () => {
    setLoading(true);
    setResult(null);
    try {
      const res = calculateDAS({ year: parseInt(year) });
      setResult(res);
      toast({ title: 'DAS Calculée', description: `${res.totals.totalEmployees} employés - IRG total: ${res.totals.totalIRG.toLocaleString()} DZD` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleExportText = () => {
    if (!result) return;
    const content = generateDASFile(result);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DAS-${result.year}-${result.companyInfo.name.replace(/\s/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Export réussi', description: 'Fichier DAS téléchargé' });
  };

  const handleExportEtat9421 = () => {
    if (!result) return;
    const lines = generateEtat9421Lines(result);
    const csv = ['NSS;Nom;Salaire Brut;Cotisations;IRG;Salaire Net',
      ...lines.map(l => `${l.nss};${l.nom};${l.salaireBrut};${l.cotisations};${l.irg};${l.salaireNet}`)
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Etat9421-${result.year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Export réussi', description: 'État 9421 téléchargé (CSV)' });
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/10 no-print">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <FileText className="h-5 w-5 text-primary" />
            Déclaration Annuelle des Salaires (DAS) — CNAS
          </CardTitle>
          <CardDescription>Génération automatique à partir de vos données RH et de paie</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end mb-6">
            <div className="w-36">
              <label className="text-xs font-medium mb-1 block">Année</label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2024, 2025, 2026].map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleCalculate} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileText className="h-4 w-4 mr-2" />}
              Calculer la DAS
            </Button>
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
              </div>
              <div className="text-right">
                <p className="text-sm font-bold">Année: {result.year}</p>
                <p className="text-xs text-muted-foreground">Généré le: {new Date(result.generatedAt).toLocaleDateString()}</p>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6 mb-6">
                <Card className="bg-muted/30 p-3 text-center"><p className="text-xl font-bold">{result.totals.totalEmployees}</p><p className="text-[10px] text-muted-foreground">Employés</p></Card>
                <Card className="bg-muted/30 p-3 text-center"><p className="text-xl font-bold text-blue-600">{result.totals.totalGross.toLocaleString()}</p><p className="text-[10px] text-muted-foreground">Brut Total</p></Card>
                <Card className="bg-muted/30 p-3 text-center"><p className="text-xl font-bold text-green-600">{result.totals.totalNet.toLocaleString()}</p><p className="text-[10px] text-muted-foreground">Net Total</p></Card>
                <Card className="bg-muted/30 p-3 text-center"><p className="text-xl font-bold text-red-600">{result.totals.totalIRG.toLocaleString()}</p><p className="text-[10px] text-muted-foreground">IRG Total</p></Card>
                <Card className="bg-muted/30 p-3 text-center"><p className="text-xl font-bold text-orange-600">{result.totals.totalCNAS.toLocaleString()}</p><p className="text-[10px] text-muted-foreground">CNAS Total</p></Card>
                <Card className="bg-muted/30 p-3 text-center"><p className="text-xl font-bold text-purple-600">{result.totals.totalCost.toLocaleString()}</p><p className="text-[10px] text-muted-foreground">Coût Total</p></Card>
              </div>

              <Table>
                <TableHeader>
                  <TableRow><TableHead>NSS</TableHead><TableHead>Nom & Prénom</TableHead><TableHead className="text-right">Brut Annuel</TableHead><TableHead className="text-right">Net Annuel</TableHead><TableHead className="text-right">IRG</TableHead><TableHead className="text-right">CNAS</TableHead><TableHead className="text-right">Jours</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {result.employees.map((e, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs font-mono">{e.nss}</TableCell>
                      <TableCell className="text-xs">{e.fullName}</TableCell>
                      <TableCell className="text-right text-xs font-mono">{e.grossAnnuel.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono">{e.netAnnuel.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono text-red-600">{e.irgAnnuel.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono text-orange-600">{e.cnasAnnuel.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono">{e.daysWorked}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow className="font-bold">
                    <TableCell colSpan={2}>TOTAUX ({result.totals.totalEmployees} employés)</TableCell>
                    <TableCell className="text-right">{result.totals.totalGross.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{result.totals.totalNet.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-red-600">{result.totals.totalIRG.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-orange-600">{result.totals.totalCNAS.toLocaleString()}</TableCell>
                    <TableCell className="text-right"></TableCell>
                  </TableRow>
                </TableFooter>
              </Table>

              <Separator className="my-4" />

              {qrUri && <div className="flex justify-end print:block hidden"><img src={qrUri} alt="QR" width={60} height={60} style={{ imageRendering: 'pixelated' }} /></div>}

              <div className="flex gap-2 justify-end no-print">
                <Button variant="outline" onClick={handleExportText}>
                  <Download className="h-4 w-4 mr-2" /> Exporter (Fichier Texte)
                </Button>
                <Button variant="outline" onClick={handleExportEtat9421}>
                  <FileText className="h-4 w-4 mr-2" /> Exporter État 9421
                </Button>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4 mr-2" /> Imprimer
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
