'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  getBankAccounts, getBankTransactions, getJournalEntriesForReconciliation,
  suggestMatches, startReconciliation, getReconciliationSessions,
  updateReconciliationSession, confirmMatch, removeMatch,
  finalizeReconciliation, generateReconciliationReport,
  deleteReconciliationSession, parseCSVStatement,
  type ReconciliationSession, type BankStatementRow,
  type ReconciliationMatchSuggestion,
} from '@/lib/rapprochement-bancaire';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Loader2, Banknote, Upload, Download, CheckCircle2, XCircle,
  Link2, Unlink, FileSpreadsheet, History, AlertCircle, FileText,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';

export function RapprochementBancaire() {
  const [accountId, setAccountId] = useState('');
  const [csvText, setCsvText] = useState('');
  const [bankRows, setBankRows] = useState<BankStatementRow[]>([]);
  const [session, setSession] = useState<ReconciliationSession | null>(null);
  const [sessions, setSessions] = useState<ReconciliationSession[]>([]);
  const [suggestions, setSuggestions] = useState<ReconciliationMatchSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('importer');
  const { toast } = useToast();

  const accounts = useMemo(() => getBankAccounts(), []);

  const refreshSessions = useCallback(() => {
    setSessions(getReconciliationSessions());
  }, []);

  useEffect(() => { refreshSessions(); }, [refreshSessions]);

  const handleParseCSV = () => {
    if (!csvText.trim()) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Collez le relevé bancaire CSV' });
      return;
    }
    try {
      const rows = parseCSVStatement(csvText);
      if (rows.length === 0) {
        toast({ variant: 'destructive', title: 'Erreur', description: 'Aucune transaction trouvée. Vérifiez le format CSV (date,libellé,montant)' });
        return;
      }
      setBankRows(rows);
      toast({ title: 'Relevé importé', description: `${rows.length} transactions trouvées` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    }
  };

  const handleStartReconciliation = () => {
    if (!accountId) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Sélectionnez un compte bancaire' });
      return;
    }
    if (bankRows.length === 0) {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Importez d\'abord un relevé CSV' });
      return;
    }
    setLoading(true);
    try {
      const newSession = startReconciliation(accountId, bankRows);
      setSession(newSession);

      const journalEntries = getJournalEntriesForReconciliation();
      const sugg = suggestMatches(bankRows, journalEntries);
      setSuggestions(sugg);

      refreshSessions();
      setActiveTab('session');
      toast({ title: 'Session créée', description: `Rapprochement ${newSession.accountName}` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmMatch = (bankRow: BankStatementRow, suggestion?: ReconciliationMatchSuggestion) => {
    if (!session) return;
    const ok = confirmMatch(
      session.id,
      bankRow,
      suggestion?.entryId,
      suggestion?.entryLabel,
      suggestion?.entryAmount,
      suggestion?.entryDate,
    );
    if (ok) {
      setSession(getReconciliationSessions().find((s: ReconciliationSession) => s.id === session.id) || null);
      toast({ title: 'Rapproché', description: `${bankRow.label.slice(0, 30)} → ${suggestion ? 'automatique' : 'sans correspondance'}` });
    }
  };

  const handleRemoveMatch = (txnId: string) => {
    if (!session) return;
    const ok = removeMatch(session.id, txnId);
    if (ok) {
      setSession(getReconciliationSessions().find((s: ReconciliationSession) => s.id === session.id) || null);
      toast({ title: 'Lien retiré' });
    }
  };

  const handleFinalize = () => {
    if (!session) return;
    const ok = finalizeReconciliation(session.id);
    if (ok) {
      setSession(getReconciliationSessions().find((s: ReconciliationSession) => s.id === session.id) || null);
      refreshSessions();
      toast({ title: 'Rapprochement finalisé', description: `${session.transactions.length} transactions rapprochées` });
    }
  };

  const handleExport = () => {
    if (!session) return;
    const content = generateReconciliationReport(session);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapprochement-${session.accountName.replace(/\s/g, '_')}-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Export réussi' });
  };

  const handleLoadSession = (sessionId: string) => {
    const s = getReconciliationSessions().find((x: ReconciliationSession) => x.id === sessionId);
    if (s) {
      setSession(s);
      setActiveTab('session');
    }
  };

  const handleDeleteSession = (sessionId: string) => {
    const ok = deleteReconciliationSession(sessionId);
    if (ok) {
      refreshSessions();
      if (session?.id === sessionId) setSession(null);
      toast({ title: 'Session supprimée' });
    }
  };

  const autoSuggestBatch = () => {
    if (!session || suggestions.length === 0) return;
    const remaining = bankRows.filter(br =>
      !session.transactions.some(t => t.bankDate === br.date && t.bankAmount === br.amount)
    );
    let count = 0;
    remaining.forEach(br => {
      const sug = suggestions.find(s =>
        !session!.transactions.some(t => t.entryId === s.entryId) &&
        Math.abs(br.amount - s.entryAmount) <= 0.02
      );
      if (sug) {
        confirmMatch(session!.id, br, sug.entryId, sug.entryLabel, sug.entryAmount, sug.entryDate, 'Auto');
        count++;
      }
    });
    setSession(getReconciliationSessions().find((s: ReconciliationSession) => s.id === session.id) || null);
    toast({ title: 'Rapprochement automatique', description: `${count} transactions rapprochées` });
  };

  const reconciledIds = new Set(session?.transactions.map(t => `${t.bankDate}-${t.bankAmount}-${t.bankLabel}`) || []);
  const remaining = bankRows.filter(br => !reconciledIds.has(`${br.date}-${br.amount}-${br.label}`));

  const totalReconciled = session?.transactions.length || 0;
  const totalBank = bankRows.length;
  const progress = totalBank > 0 ? Math.round((totalReconciled / totalBank) * 100) : 0;

  return (
    <div className="space-y-6">
      <Card className="border-primary/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <Banknote className="h-5 w-5 text-primary" />
            Rapprochement Bancaire
          </CardTitle>
          <CardDescription>
            Importez votre relevé bancaire CSV et rapprochez les transactions avec votre comptabilité
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="importer"><Upload className="mr-2 h-4 w-4" />Importer</TabsTrigger>
              <TabsTrigger value="session" disabled={!session}><Link2 className="mr-2 h-4 w-4" />Rapprochement</TabsTrigger>
              <TabsTrigger value="historique"><History className="mr-2 h-4 w-4" />Historique</TabsTrigger>
            </TabsList>

            <TabsContent value="importer">
              <div className="space-y-4">
                <div className="flex flex-wrap gap-4 items-end">
                  <div className="w-64">
                    <label className="text-xs font-medium mb-1 block">Compte bancaire</label>
                    <Select value={accountId} onValueChange={setAccountId}>
                      <SelectTrigger><SelectValue placeholder="Sélectionner un compte" /></SelectTrigger>
                      <SelectContent>
                        {accounts.map((a: any) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.name || a.account_number} — {a.balance?.toLocaleString()} DZD
                          </SelectItem>
                        ))}
                        {accounts.length === 0 && (
                          <SelectItem value="_none" disabled>Aucun compte bancaire</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium mb-1 block">Relevé bancaire (CSV)</label>
                  <p className="text-xs text-muted-foreground mb-2">
                    Format attendu: <code>date,libellé,montant,référence</code> (1 ligne = 1 transaction)
                  </p>
                  <Textarea
                    placeholder={`01/01/2024,Virement client Dupont,150000,VIRE123\n05/01/2024,Facture électricité,-25000,FAC-2024-001\n10/01/2024,Salaire janvier,-450000,PAIE-0124`}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="font-mono text-xs min-h-[120px]"
                  />
                </div>

                <div className="flex gap-2">
                  <Button onClick={handleParseCSV} variant="outline">
                    <FileText className="h-4 w-4 mr-2" />Analyser le CSV
                  </Button>
                  <Button onClick={handleStartReconciliation} disabled={loading || bankRows.length === 0}>
                    {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Link2 className="h-4 w-4 mr-2" />}
                    Démarrer le rapprochement
                  </Button>
                </div>

                {bankRows.length > 0 && (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Libellé</TableHead>
                          <TableHead className="text-right">Montant</TableHead>
                          <TableHead>Référence</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {bankRows.map((row, i) => (
                          <TableRow key={i}>
                            <TableCell className="text-xs">{row.date}</TableCell>
                            <TableCell className="text-xs">{row.label}</TableCell>
                            <TableCell className={`text-right font-mono text-xs ${row.amount < 0 ? 'text-red-600' : 'text-green-600'}`}>
                              {row.amount.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-xs font-mono">{row.reference || '-'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="session">
              {session && (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-4">
                    <Card className="bg-muted/30 p-3 text-center">
                      <p className="text-lg font-bold text-blue-600">{session.soldeBanque.toLocaleString()}</p>
                      <p className="text-[10px] text-muted-foreground">Solde Banque</p>
                    </Card>
                    <Card className="bg-muted/30 p-3 text-center">
                      <p className="text-lg font-bold text-purple-600">{session.soldeComptable.toLocaleString()}</p>
                      <p className="text-[10px] text-muted-foreground">Solde Comptable</p>
                    </Card>
                    <Card className="bg-muted/30 p-3 text-center">
                      <p className={`text-lg font-bold ${session.ecart === 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {session.ecart.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-muted-foreground">Écart</p>
                    </Card>
                    <Card className="bg-muted/30 p-3 text-center">
                      <p className="text-lg font-bold">{progress}%</p>
                      <p className="text-[10px] text-muted-foreground">Progression ({totalReconciled}/{totalBank})</p>
                    </Card>
                  </div>

                  <div className="flex gap-2">
                    <Button size="sm" onClick={autoSuggestBatch} disabled={suggestions.length === 0 || session.statut === 'finalise'}>
                      <Link2 className="h-4 w-4 mr-1" /> Rapprocher automatiquement
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleExport}>
                      <Download className="h-4 w-4 mr-1" /> Exporter rapport
                    </Button>
                    <Button size="sm" variant="default" onClick={handleFinalize} disabled={session.statut === 'finalise'}>
                      <CheckCircle2 className="h-4 w-4 mr-1" /> Finaliser
                    </Button>
                    <Badge variant={session.statut === 'finalise' ? 'default' : 'secondary'} className="ml-auto">
                      {session.statut === 'finalise' ? 'Finalisé' : 'En cours'}
                    </Badge>
                  </div>

                  <Separator />

                  <div>
                    <h3 className="text-sm font-semibold mb-2">
                      Transactions bancaires ({remaining.length} non rapprochées)
                    </h3>
                    <div className="rounded-md border max-h-80 overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Libellé</TableHead>
                            <TableHead className="text-right">Montant</TableHead>
                            <TableHead>Suggestion</TableHead>
                            <TableHead className="w-24">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {remaining.map((row, i) => {
                            const sug = suggestions.find(s => s.bankIndex === bankRows.indexOf(row));
                            return (
                              <TableRow key={i}>
                                <TableCell className="text-xs">{row.date}</TableCell>
                                <TableCell className="text-xs">{row.label}</TableCell>
                                <TableCell className={`text-right font-mono text-xs ${row.amount < 0 ? 'text-red-600' : 'text-green-600'}`}>
                                  {row.amount.toLocaleString()}
                                </TableCell>
                                <TableCell>
                                  {sug ? (
                                    <div className="text-xs">
                                      <span className="text-muted-foreground">{sug.entryLabel?.slice(0, 25)}</span>
                                      <Badge variant="outline" className="ml-1 text-[10px]">{(sug.score * 100).toFixed(0)}%</Badge>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <div className="flex gap-1">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 px-2"
                                      onClick={() => handleConfirmMatch(row, sug)}
                                      disabled={session.statut === 'finalise'}
                                    >
                                      <CheckCircle2 className="h-3 w-3 text-green-600" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 px-2"
                                      onClick={() => handleConfirmMatch(row, undefined)}
                                      disabled={session.statut === 'finalise'}
                                    >
                                      <XCircle className="h-3 w-3 text-muted-foreground" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                          {remaining.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center text-muted-foreground">
                                Toutes les transactions sont rapprochées
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>

                  {session.transactions.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold mb-2">
                        Transactions rapprochées ({session.transactions.length})
                      </h3>
                      <div className="rounded-md border max-h-60 overflow-y-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Date banque</TableHead>
                              <TableHead>Libellé</TableHead>
                              <TableHead className="text-right">Montant</TableHead>
                              <TableHead>Correspondance</TableHead>
                              <TableHead>Score</TableHead>
                              <TableHead className="w-16"></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {session.transactions.map((txn) => (
                              <TableRow key={txn.id}>
                                <TableCell className="text-xs">{txn.bankDate}</TableCell>
                                <TableCell className="text-xs">{txn.bankLabel.slice(0, 30)}</TableCell>
                                <TableCell className="text-right font-mono text-xs">{txn.bankAmount.toLocaleString()}</TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  {txn.entryLabel ? txn.entryLabel.slice(0, 25) : 'Sans correspondance'}
                                </TableCell>
                                <TableCell>
                                  <Badge variant={txn.confidence >= 1 ? 'default' : 'outline'} className="text-[10px]">
                                    {(txn.confidence * 100).toFixed(0)}%
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2"
                                    onClick={() => handleRemoveMatch(txn.id)}
                                    disabled={session.statut === 'finalise'}
                                  >
                                    <Unlink className="h-3 w-3 text-destructive" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="historique">
              {sessions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertCircle className="h-8 w-8 mx-auto mb-2" />
                  <p>Aucune session de rapprochement</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {sessions.map((s) => (
                    <Card key={s.id} className="cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => handleLoadSession(s.id)}>
                      <CardContent className="p-4 flex items-center justify-between">
                        <div>
                          <p className="font-medium text-sm">{s.accountName}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(s.startDate).toLocaleDateString('fr-FR')} — {new Date(s.endDate).toLocaleDateString('fr-FR')}
                          </p>
                          <div className="flex gap-2 mt-1">
                            <Badge variant="outline" className="text-[10px]">
                              {s.transactions.length} rapprochées
                            </Badge>
                            <Badge variant={s.statut === 'finalise' ? 'default' : 'secondary'} className="text-[10px]">
                              {s.statut === 'finalise' ? 'Finalisé' : 'En cours'}
                            </Badge>
                            <span className={`text-xs ${s.ecart === 0 ? 'text-green-600' : 'text-red-600'}`}>
                              Écart: {s.ecart.toLocaleString()} DZD
                            </span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => { e.stopPropagation(); handleDeleteSession(s.id); }}
                        >
                          <XCircle className="h-4 w-4 text-destructive" />
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
