'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowRight, CheckCircle2, Upload, FileText, Download, Loader2 } from "lucide-react";
import { localDatabase } from '@/lib/database';
import { useToast } from '@/hooks/use-toast';
import { parseCSVStatement, matchTransactions, reconcileTransactions, type BankStatementRow } from '@/lib/bank-import';

const formatCurrency = (amount: number) =>
  amount.toLocaleString('fr-DZ', { style: 'decimal', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function BankReconciliation() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [bankRows, setBankRows] = useState<BankStatementRow[]>([]);
  const [companyEntries, setCompanyEntries] = useState<Array<{ date: string; label: string; amount: number; id: string }>>([]);
  const [selectedBank, setSelectedBank] = useState<Set<string>>(new Set());
  const [selectedCompany, setSelectedCompany] = useState<Set<string>>(new Set());
  const [matched, setMatched] = useState<Array<{ bank: BankStatementRow; match?: { id: string; label: string; confidence: number } }>>([]);
  const [loading, setLoading] = useState(true);
  const [accountId, setAccountId] = useState('default');

  const loadData = useCallback(() => {
    setLoading(true);
    try {
      const invoices = localDatabase.getTable('invoices') as any[];
      const entries = invoices.map((inv: any) => ({
        date: inv.date || inv.issueDate || '',
        label: `Facture ${inv.number || ''} - ${inv.clientName || ''}`,
        amount: inv.totalTTC || 0,
        id: `inv-${inv.id}`,
      }));

      const journalEntries = localDatabase.getTable('journal_entries') as any[];
      journalEntries.forEach((je: any) => {
        entries.push({
          date: je.date || '',
          label: je.label || '',
          amount: (je.credit || 0) - (je.debit || 0),
          id: `je-${je.id}`,
        });
      });

      const employees = localDatabase.getTable('employees') as any[];
      employees.forEach((emp: any) => {
        entries.push({
          date: new Date().toISOString().slice(0, 10),
          label: `Salaire ${emp.first_name || ''} ${emp.last_name || ''}`,
          amount: -(emp.salary || 0),
          id: `sal-${emp.id}`,
        });
      });

      entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setCompanyEntries(entries);
    } catch (e) {
      toast({ title: 'Erreur', description: 'Impossible de charger les données.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      const rows = parseCSVStatement(text);
      if (rows.length === 0) {
        toast({ title: 'Erreur', description: 'Format de fichier invalide. Assurez-vous d\'avoir les colonnes date, libellé, montant.', variant: 'destructive' });
        return;
      }
      setBankRows(rows);
      const matches = matchTransactions(rows, companyEntries);
      setMatched(matches);
      toast({ title: 'Succès', description: `${rows.length} transactions importées.` });
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const toggleBank = (id: string) => {
    setSelectedBank(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleCompany = (id: string) => {
    setSelectedCompany(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleReconcile = () => {
    const matchedIds = Array.from(selectedBank);
    reconcileTransactions(accountId, matchedIds);
    toast({ title: 'Succès', description: `${matchedIds.length} transactions rapprochées.` });
    setSelectedBank(new Set());
    setSelectedCompany(new Set());
  };

  const bankTotal = Array.from(selectedBank).reduce((s, id) => {
    const idx = parseInt(id.replace('bank-', ''));
    return s + (bankRows[idx]?.amount || 0);
  }, 0);

  const companyTotal = Array.from(selectedCompany).reduce((s, id) => {
    const idx = parseInt(id.replace('comp-', ''));
    return s + (companyEntries[idx]?.amount || 0);
  }, 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Import Relevé Bancaire</CardTitle>
          <CardDescription>
            Importez votre relevé bancaire au format CSV (colonnes : date, libellé, montant).
            Les correspondances automatiques avec vos opérations comptables seront détectées.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              className="max-w-sm"
            />
            {bankRows.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                {bankRows.length} lignes importées
              </Badge>
            )}
          </div>
          {bankRows.length > 0 && matched.length > 0 && (
            <div className="mt-4 p-3 bg-muted/50 rounded-md text-xs space-y-1">
              <p className="font-medium">Correspondances automatiques :</p>
              {matched.filter(m => m.match).map((m, i) => (
                <p key={i} className="text-muted-foreground">
                  <Badge variant="outline" className="text-[10px] mr-1">{(m.match!.confidence * 100).toFixed(0)}%</Badge>
                  {m.bank.label} → {m.match!.label}
                </p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rapprochement Bancaire</CardTitle>
          <CardDescription>
            {bankRows.length > 0
              ? `${bankRows.length} transactions bancaires — ${companyEntries.length} opérations comptables`
              : 'Importez d\'abord un relevé bancaire.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  Relevé Bancaire
                  {bankRows.length > 0 && <Badge variant="outline" className="text-[10px]">{bankRows.length}</Badge>}
                </h3>
                <div className="border rounded-lg max-h-80 overflow-y-auto">
                  <Table>
                    <TableHeader className="sticky top-0 bg-card">
                      <TableRow>
                        <TableHead className="w-[40px]"></TableHead>
                        <TableHead>Libellé</TableHead>
                        <TableHead className="text-right">Montant</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bankRows.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-6">
                            Aucune donnée bancaire. Importez un CSV.
                          </TableCell>
                        </TableRow>
                      ) : bankRows.map((row, i) => (
                        <TableRow key={`bank-${i}`}>
                          <TableCell>
                            <Checkbox
                              checked={selectedBank.has(`bank-${i}`)}
                              onCheckedChange={() => toggleBank(`bank-${i}`)}
                            />
                          </TableCell>
                          <TableCell>
                            <p className="text-xs font-medium truncate max-w-[200px]">{row.label}</p>
                            <p className="text-[10px] text-muted-foreground">{row.date}</p>
                          </TableCell>
                          <TableCell className={`text-right font-mono text-xs ${row.amount < 0 ? 'text-red-500' : 'text-green-500'}`}>
                            {formatCurrency(row.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <Download className="h-4 w-4 text-primary" />
                  Opérations Comptables
                  <Badge variant="outline" className="text-[10px]">{companyEntries.length}</Badge>
                </h3>
                <div className="border rounded-lg max-h-80 overflow-y-auto">
                  <Table>
                    <TableHeader className="sticky top-0 bg-card">
                      <TableRow>
                        <TableHead className="w-[40px]"></TableHead>
                        <TableHead>Libellé</TableHead>
                        <TableHead className="text-right">Montant</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {companyEntries.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-xs text-muted-foreground py-6">
                            Aucune opération comptable.
                          </TableCell>
                        </TableRow>
                      ) : companyEntries.slice(0, 50).map((entry, i) => (
                        <TableRow key={`comp-${i}`}>
                          <TableCell>
                            <Checkbox
                              checked={selectedCompany.has(`comp-${i}`)}
                              onCheckedChange={() => toggleCompany(`comp-${i}`)}
                            />
                          </TableCell>
                          <TableCell>
                            <p className="text-xs font-medium truncate max-w-[200px]">{entry.label}</p>
                            <p className="text-[10px] text-muted-foreground">{entry.date}</p>
                          </TableCell>
                          <TableCell className={`text-right font-mono text-xs ${entry.amount < 0 ? 'text-red-500' : 'text-green-500'}`}>
                            {formatCurrency(entry.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col items-center gap-4 border-t pt-4">
          <div className="flex items-center gap-6 text-sm">
            <div className="text-center">
              <p className="text-muted-foreground text-xs">Sélection bancaire</p>
              <p className="font-bold">{selectedBank.size} transactions</p>
              <p className="font-mono text-xs">{formatCurrency(bankTotal)} DZD</p>
            </div>
            <ArrowRight className="h-5 w-5 text-muted-foreground" />
            <div className="text-center">
              <p className="text-muted-foreground text-xs">Sélection comptable</p>
              <p className="font-bold">{selectedCompany.size} opérations</p>
              <p className="font-mono text-xs">{formatCurrency(companyTotal)} DZD</p>
            </div>
          </div>
          <Button
            onClick={handleReconcile}
            disabled={selectedBank.size === 0 || selectedCompany.size === 0}
          >
            <CheckCircle2 className="mr-2 h-4 w-4" />
            Rapprocher les transactions
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
