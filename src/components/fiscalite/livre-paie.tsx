'use client';

import { useState, useEffect } from 'react';
import { localDatabase } from '@/lib/database';
import { TAX_CONFIG } from '@/lib/config';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, BookText, Download, Printer } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import QRCode from 'qrcode';
import { useAuth } from '@/components/providers/auth-provider';

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

interface PayrollLine {
  nss: string;
  nom: string;
  poste: string;
  brut: number;
  cnas: number;
  irg: number;
  cacobatph: number;
  net: number;
  chargePatronale: number;
  coutTotal: number;
}

export function LivrePaie() {
  const { company } = useAuth();
  const c = company || { name: 'Entreprise', address: '', nif: '', rc: '', ai: '', phone: '', email: '' };
  const [month, setMonth] = useState(new Date().getMonth().toString());
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [lines, setLines] = useState<PayrollLine[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [qrUri, setQrUri] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    if (!lines) { setQrUri(''); return; }
    QRCode.toDataURL(`LivrePaie-${MONTHS[parseInt(month)]}-${year}`, { width: 80, margin: 1 }).then(setQrUri).catch(() => {});
  }, [lines, month, year]);

  const handleCalculate = () => {
    setLoading(true);
    try {
      const employees = localDatabase.getTable('employees');
      const payslips = localDatabase.getTable('payslips');

      const result = employees.map((emp: any) => {
        const brut = Number(emp.salary) || 0;
        const cnas = Math.round(brut * TAX_CONFIG.cnas.employee);
        const cacobatph = Math.round(brut * TAX_CONFIG.cacobatph);
        const profExpenses = Math.min(brut * 0.10, 1000);
        const taxable = Math.max(0, brut - cnas - profExpenses);

        let irg = 0;
        for (const b of TAX_CONFIG.irg.brackets) {
          if (taxable > b.min) irg += (Math.min(taxable, b.max) - b.min) * b.rate;
        }
        irg = Math.round(irg);

        const net = brut - cnas - irg;
        const chargePatronale = Math.round(brut * TAX_CONFIG.cnas.employer + brut * TAX_CONFIG.cacobatph);
        const coutTotal = brut + chargePatronale;

        return { nss: emp.nss || 'N/A', nom: emp.name || 'N/A', poste: emp.role || emp.poste || '', brut, cnas, irg, cacobatph, net, chargePatronale, coutTotal };
      });

      setLines(result);
      toast({ title: 'Livre de Paie généré', description: `${result.length} employés - Masse salariale: ${result.reduce((s, l) => s + l.brut, 0).toLocaleString()} DZD` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!lines) return;
    const headers = ['NSS;Nom;Poste;Brut;CNAS;IRG;CACOBATPH;Net;Charge Patronale;Coût Total'];
    const csv = [...headers, ...lines.map(l =>
      `${l.nss};${l.nom};${l.poste};${l.brut};${l.cnas};${l.irg};${l.cacobatph};${l.net};${l.chargePatronale};${l.coutTotal}`
    )].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LivrePaie-${MONTHS[parseInt(month)]}-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Export réussi', description: 'Fichier CSV téléchargé' });
  };

  const totals = lines ? lines.reduce((s, l) => ({
    brut: s.brut + l.brut, cnas: s.cnas + l.cnas, irg: s.irg + l.irg,
    cacobatph: s.cacobatph + l.cacobatph, net: s.net + l.net,
    chargePatronale: s.chargePatronale + l.chargePatronale, coutTotal: s.coutTotal + l.coutTotal,
  }), { brut: 0, cnas: 0, irg: 0, cacobatph: 0, net: 0, chargePatronale: 0, coutTotal: 0 }) : null;

  return (
    <div className="space-y-6">
      <Card className="border-primary/10 no-print">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <BookText className="h-5 w-5 text-primary" />
            Livre de Paie — Registre CNAS
          </CardTitle>
          <CardDescription>Registre mensuel conforme à la réglementation algérienne</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end mb-6">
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
                  {[2024, 2025, 2026].map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleCalculate} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <BookText className="h-4 w-4 mr-2" />}
              Générer le Livre de Paie
            </Button>
          </div>
        </CardContent>
      </Card>

      {lines && (
        <Card className="border-primary/10">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold">Livre de Paie — {MONTHS[parseInt(month)]} {year}</CardTitle>
              <CardDescription>{c.name} | NIF: {c.nif} | RC: {c.rc}</CardDescription>
            </div>
            <div className="flex gap-2 no-print">
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-4 w-4 mr-2" /> CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-2" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>NSS</TableHead>
                    <TableHead>Nom & Prénom</TableHead>
                    <TableHead>Poste</TableHead>
                    <TableHead className="text-right">Salaire Brut</TableHead>
                    <TableHead className="text-right">CNAS (9%)</TableHead>
                    <TableHead className="text-right">IRG</TableHead>
                    <TableHead className="text-right">CACOBATPH</TableHead>
                    <TableHead className="text-right">Net à Payer</TableHead>
                    <TableHead className="text-right">Charge Patronale</TableHead>
                    <TableHead className="text-right">Coût Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((l, i) => (
                    <TableRow key={i}>
                      <TableCell className="text-xs font-mono">{l.nss}</TableCell>
                      <TableCell className="text-xs font-medium">{l.nom}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{l.poste}</TableCell>
                      <TableCell className="text-right text-xs font-mono">{l.brut.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono text-orange-600">{l.cnas.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono text-red-600">{l.irg.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono">{l.cacobatph.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono font-bold text-green-600">{l.net.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono text-purple-600">{l.chargePatronale.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-xs font-mono font-bold">{l.coutTotal.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                {totals && (
                  <TableFooter>
                    <TableRow className="font-bold">
                      <TableCell colSpan={3}>TOTAUX ({lines.length} employés)</TableCell>
                      <TableCell className="text-right">{totals.brut.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-orange-600">{totals.cnas.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-red-600">{totals.irg.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{totals.cacobatph.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-green-600">{totals.net.toLocaleString()}</TableCell>
                      <TableCell className="text-right text-purple-600">{totals.chargePatronale.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{totals.coutTotal.toLocaleString()}</TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>

            <Separator className="my-4" />

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="p-3 bg-muted/30 rounded-lg text-center">
                <p className="text-xs text-muted-foreground">Masse Salariale Brute</p>
                <p className="text-lg font-bold">{totals?.brut.toLocaleString()} DZD</p>
              </div>
              <div className="p-3 bg-muted/30 rounded-lg text-center">
                <p className="text-xs text-muted-foreground">Total Charges Sociales</p>
                <p className="text-lg font-bold text-orange-600">{(totals ? totals.cnas + totals.cacobatph : 0).toLocaleString()} DZD</p>
              </div>
              <div className="p-3 bg-muted/30 rounded-lg text-center">
                <p className="text-xs text-muted-foreground">Total IRG Retenu</p>
                <p className="text-lg font-bold text-red-600">{totals?.irg.toLocaleString()} DZD</p>
              </div>
              <div className="p-3 bg-muted/30 rounded-lg text-center">
                <p className="text-xs text-muted-foreground">Coût Total Employeur</p>
                <p className="text-lg font-bold text-purple-600">{totals?.coutTotal.toLocaleString()} DZD</p>
              </div>
            </div>

            {qrUri && <div className="flex justify-end"><img src={qrUri} alt="QR" width={60} height={60} style={{ imageRendering: 'pixelated' }} className="hidden print:block mt-4" /></div>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
