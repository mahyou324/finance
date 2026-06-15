'use client';

import { useState, useEffect, useMemo } from 'react';
import { getSoldesCompte, effectuerLettrage, annulerLettrage, getEcheancier, type LettrageResult } from '@/lib/lettrage-comptable';
import { localDatabase } from '@/lib/database';
import { TABLES } from '@/lib/config';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, CheckCircle2, XCircle, Link2, Unlink, Search, CalendarDays } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';

export function LettrageComptable() {
  const [compteCode, setCompteCode] = useState('411');
  const [result, setResult] = useState<LettrageResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [echeancier, setEcheancier] = useState<ReturnType<typeof getEcheancier> | null>(null);
  const [tiersFilter, setTiersFilter] = useState('');
  const { toast } = useToast();

  const accounts = useMemo(() => {
    const all = localDatabase.getTable(TABLES.ACCOUNTS) as any[];
    return all.filter((a: any) => a.code?.startsWith('41') || a.code?.startsWith('40') || a.code?.startsWith('42'));
  }, []);

  const handleSearch = () => {
    setLoading(true);
    setResult(null);
    setSelectedIds(new Set());
    try {
      const res = getSoldesCompte(compteCode);
      setResult(res);
      setEcheancier(getEcheancier());
      toast({ title: 'Lettrage chargé', description: `${res.encours.length} écritures trouvées` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleLettrage = () => {
    if (selectedIds.size < 2) {
      toast({ variant: 'destructive', title: 'Sélection', description: 'Sélectionnez au moins 2 écritures à lettrer' });
      return;
    }
    const selectedLines = result?.encours.filter(e => selectedIds.has(e.id)) || [];
    const montants = selectedLines.map(e => e.montant);
    if (montants.length === 0) return;
    const montant = Math.min(...montants);
    const ok = effectuerLettrage({
      ecrituresIds: Array.from(selectedIds),
      montant,
      type: compteCode.startsWith('41') ? 'client' : 'fournisseur',
      reference: compteCode,
      userId: 'current',
      userName: 'Utilisateur',
    });
    if (ok) {
      toast({ title: 'Lettrage effectué', description: `${montant.toLocaleString()} DZD lettrés` });
      handleSearch();
    } else {
      toast({ variant: 'destructive', title: 'Erreur', description: 'Échec du lettrage' });
    }
  };

  const handleUnlink = (lettrageId: string) => {
    const ok = annulerLettrage(lettrageId);
    if (ok) {
      toast({ title: 'Lettrage annulé' });
      handleSearch();
    }
  };

  const totalSelection = Array.from(selectedIds)
    .map(id => result?.encours.find(e => e.id === id))
    .reduce((s, e) => s + (e?.montant || 0), 0);

  return (
    <div className="space-y-6">
      <Card className="border-primary/10 no-print">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <Link2 className="h-5 w-5 text-primary" />
            Lettrage Comptable
          </CardTitle>
          <CardDescription>Lettrage des comptes clients (41), fournisseurs (40) et tiers (42)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 mb-6">
            <div className="w-48">
              <label className="text-xs font-medium mb-1 block">Compte à lettrer</label>
              <Select value={compteCode} onValueChange={setCompteCode}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a: any) => (
                    <SelectItem key={a.code || a.id} value={a.code}>{a.code} - {a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={handleSearch} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}
                Charger
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {result && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="bg-muted/30 p-4 text-center">
              <p className="text-2xl font-bold text-blue-600">{result.solde.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Solde du compte {result.compteCode}</p>
            </Card>
            <Card className="bg-muted/30 p-4 text-center">
              <p className="text-2xl font-bold text-green-600">{result.totalDebit.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Total débit</p>
            </Card>
            <Card className="bg-muted/30 p-4 text-center">
              <p className="text-2xl font-bold text-orange-600">{result.totalCredit.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Total crédit</p>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Écritures à lettrer ({result.encours.length})</CardTitle>
                <div className="flex gap-2 items-center">
                  <span className="text-xs text-muted-foreground">Sélection: {totalSelection.toLocaleString()} DZD</span>
                  <Button size="sm" onClick={handleLettrage} disabled={selectedIds.size < 2}>
                    <CheckCircle2 className="h-4 w-4 mr-1" /> Lettrer
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="max-h-80 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>Réf.</TableHead>
                    <TableHead>Tiers</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Échéance</TableHead>
                    <TableHead className="text-right">Montant</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Sens</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.encours.map((e, i) => (
                    <TableRow key={i} className={e.tiersName?.toLowerCase().includes(tiersFilter.toLowerCase()) ? '' : tiersFilter ? 'hidden' : ''}>
                      <TableCell>
                        <Checkbox checked={selectedIds.has(e.id)} onCheckedChange={() => toggleSelection(e.id)} />
                      </TableCell>
                      <TableCell className="text-xs font-mono">{e.reference.slice(0, 12)}</TableCell>
                      <TableCell className="text-xs">{e.tiersName || '-'}</TableCell>
                      <TableCell className="text-xs">{new Date(e.date).toLocaleDateString('fr-FR')}</TableCell>
                      <TableCell className="text-xs">{new Date(e.dateEcheance).toLocaleDateString('fr-FR')}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{e.montant.toLocaleString()}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{e.type}</Badge></TableCell>
                      <TableCell>
                        <Badge variant={e.sens === 'debiteur' ? 'default' : 'secondary'} className="text-xs">
                          {e.sens === 'debiteur' ? 'Débit' : 'Crédit'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {result.encours.length === 0 && (
                    <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">Aucune écriture à lettrer</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {result.propositions.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Propositions de lettrage ({result.propositions.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Écritures</TableHead><TableHead className="text-right">Montant</TableHead><TableHead>Score</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.propositions.slice(0, 5).map((p, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs">{p.ecritures.join(', ')}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{p.montant.toLocaleString()}</TableCell>
                        <TableCell><Badge>{p.score}%</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {result.lettragesExistants.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Lettrages existants ({result.lettragesExistants.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Date</TableHead><TableHead className="text-right">Montant</TableHead><TableHead>Réf.</TableHead><TableHead className="w-20"></TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.lettragesExistants.map((l, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs">{new Date(l.date).toLocaleDateString('fr-FR')}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{l.montant.toLocaleString()}</TableCell>
                        <TableCell className="text-xs">{l.reference}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => handleUnlink(l.id)}>
                            <Unlink className="h-3 w-3 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {echeancier && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 font-semibold">
                  <CalendarDays className="h-4 w-4" />
                  Échéancier
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-lg font-bold text-green-600">{echeancier.aEchoir.toLocaleString()} DZD</p>
                    <p className="text-xs text-muted-foreground">À échoir</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-red-600">{echeancier.totalEchu.toLocaleString()} DZD</p>
                    <p className="text-xs text-muted-foreground">Échu ({echeancier.echues.length} factures)</p>
                  </div>
                </div>
                {echeancier.echues.length > 0 && (
                  <div className="mt-2 max-h-32 overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow><TableHead>Réf.</TableHead><TableHead className="text-right">Montant</TableHead><TableHead>Retard</TableHead></TableRow>
                      </TableHeader>
                      <TableBody>
                        {echeancier.echues.map((e, i) => (
                          <TableRow key={i}>
                            <TableCell className="text-xs">{e.reference.slice(0, 15)}</TableCell>
                            <TableCell className="text-right text-xs font-mono">{e.montant.toLocaleString()}</TableCell>
                            <TableCell><Badge variant="destructive" className="text-xs">{e.joursRetard}j</Badge></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
