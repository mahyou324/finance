'use client';

import { useState, useEffect } from 'react';
import {
  genererRelances, getRelances, marquerEnvoyee, genererTemplateRelance,
  getStatistiquesRelances, envoyerRelanceEmail,
  type Relance, type NiveauRelance,
} from '@/lib/relances-clients';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Bell, Mail, Phone, FileText, Send, RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { logger } from '@/lib/logger';

const NIVEAU_LABELS: Record<NiveauRelance, string> = {
  amiable: 'Amiable',
  mise_en_demeure: 'Mise en demeure',
  contentieux: 'Contentieux',
};

const NIVEAU_VARIANTS: Record<NiveauRelance, string> = {
  amiable: 'default',
  mise_en_demeure: 'secondary',
  contentieux: 'destructive',
} as any;

export function RelancesClients() {
  const [relances, setRelances] = useState<Relance[]>([]);
  const [stats, setStats] = useState<ReturnType<typeof getStatistiquesRelances> | null>(null);
  const [loading, setLoading] = useState(false);
  const [filtreNiveau, setFiltreNiveau] = useState<string>('all');
  const [filtreStatut, setFiltreStatut] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { toast } = useToast();

  const loadData = () => {
    const all = getRelances();
    setRelances(all);
    setStats(getStatistiquesRelances());
  };

  useEffect(() => { loadData(); }, []);

  const handleGenerer = () => {
    setLoading(true);
    try {
      const res = genererRelances();
      loadData();
      toast({
        title: 'Relances générées',
        description: `${res.totalImpayes} relances générées (${res.relancesParNiveau.amiable} amiables, ${res.relancesParNiveau.mise_en_demeure} mises en demeure, ${res.relancesParNiveau.contentieux} contentieux)`,
      });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleEnvoyer = (relanceId: string, canal: 'email' | 'telephone' | 'courrier') => {
    if (canal === 'email') {
      const ok = envoyerRelanceEmail(relanceId);
      if (ok) {
        toast({ title: 'Email envoyé', description: 'La relance a été envoyée par email' });
        loadData();
      } else {
        toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible d\'envoyer l\'email (client sans email ?)' });
      }
    } else {
      const ok = marquerEnvoyee(relanceId, canal);
      if (ok) {
        toast({ title: 'Relance envoyée', description: `Marquée comme envoyée par ${canal}` });
        loadData();
      }
    }
  };

  const handleEnvoyerTout = () => {
    const planifiees = relances.filter(r => r.statut === 'planifiee' && r.clientEmail);
    let envoyees = 0;
    let sansEmail = 0;
    for (const r of planifiees) {
      const ok = envoyerRelanceEmail(r.id);
      if (ok) envoyees++; else sansEmail++;
    }
    toast({
      title: 'Envoi groupé terminé',
      description: `${envoyees} envoyées, ${sansEmail} sans email`,
    });
    loadData();
  };

  const niveauBadge = (niveau: NiveauRelance) => (
    <Badge variant={NIVEAU_VARIANTS[niveau] as any}>{NIVEAU_LABELS[niveau]}</Badge>
  );

  const statutBadge = (statut: string) => {
    const variants: Record<string, string> = { planifiee: 'outline', envoyee: 'default', payee: 'secondary', echouee: 'destructive' };
    const labels: Record<string, string> = { planifiee: 'Planifiée', envoyee: 'Envoyée', payee: 'Payée', echouee: 'Échouée' };
    return <Badge variant={(variants[statut] || 'outline') as any}>{labels[statut] || statut}</Badge>;
  };

  const filtered = relances.filter(r => {
    if (filtreNiveau !== 'all' && r.niveau !== filtreNiveau) return false;
    if (filtreStatut !== 'all' && r.statut !== filtreStatut) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <Card className="border-primary/10 no-print">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-headline">
            <Bell className="h-5 w-5 text-primary" />
            Relances Clients Automatiques
          </CardTitle>
          <CardDescription>Générez et suivez les relances clients multi-niveaux</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 mb-6">
            <Button onClick={handleGenerer} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RotateCcw className="h-4 w-4 mr-2" />}
              Générer les relances
            </Button>
            <Button variant="outline" onClick={handleEnvoyerTout} disabled={relances.filter(r => r.statut === 'planifiee' && r.clientEmail).length === 0}>
              <Send className="h-4 w-4 mr-2" />
              Envoyer tout par email
            </Button>
          </div>

          {stats && (
            <div className="grid gap-4 md:grid-cols-4 mb-4">
              <Card className="bg-muted/30 p-4 text-center">
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-xs text-muted-foreground">Total relances</p>
              </Card>
              <Card className="bg-muted/30 p-4 text-center">
                <p className="text-2xl font-bold text-orange-600">{stats.montantTotal.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Montant total impayé</p>
              </Card>
              <Card className="bg-muted/30 p-4 text-center">
                <p className="text-2xl font-bold text-green-600">{stats.envoyees}</p>
                <p className="text-xs text-muted-foreground">Relances envoyées</p>
              </Card>
              <Card className="bg-muted/30 p-4 text-center">
                <p className="text-2xl font-bold text-red-600">{stats.parNiveau.contentieux}</p>
                <p className="text-xs text-muted-foreground">En contentieux</p>
              </Card>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <CardTitle className="text-sm font-semibold">Liste des relances</CardTitle>
            <div className="flex gap-2">
              <Select value={filtreNiveau} onValueChange={setFiltreNiveau}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous niveaux</SelectItem>
                  <SelectItem value="amiable">Amiable</SelectItem>
                  <SelectItem value="mise_en_demeure">Mise en demeure</SelectItem>
                  <SelectItem value="contentieux">Contentieux</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filtreStatut} onValueChange={setFiltreStatut}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous statuts</SelectItem>
                  <SelectItem value="planifiee">Planifiée</SelectItem>
                  <SelectItem value="envoyee">Envoyée</SelectItem>
                  <SelectItem value="payee">Payée</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Facture</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead>Retard</TableHead>
                <TableHead>Niveau</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="w-40">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <>
                  <TableRow key={r.id} className="cursor-pointer" onClick={() => setExpandedId(expandedId === r.id ? null : r.id)}>
                    <TableCell className="font-medium">{r.clientName}</TableCell>
                    <TableCell className="text-xs font-mono">{r.factureReference.slice(0, 16)}</TableCell>
                    <TableCell className="text-right font-mono">{r.montantDu.toLocaleString()}</TableCell>
                    <TableCell><Badge variant="destructive" className="text-xs">{r.joursRetard}j</Badge></TableCell>
                    <TableCell>{niveauBadge(r.niveau)}</TableCell>
                    <TableCell>{statutBadge(r.statut)}</TableCell>
                    <TableCell>
                      <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        {r.statut !== 'envoyee' && r.statut !== 'payee' && (
                          <>
                            <Button variant="ghost" size="sm" onClick={() => handleEnvoyer(r.id, 'email')}>
                              <Mail className="h-3 w-3" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleEnvoyer(r.id, 'telephone')}>
                              <Phone className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                        {r.statut === 'payee' && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                      </div>
                    </TableCell>
                  </TableRow>
                  {expandedId === r.id && (
                    <TableRow key={`${r.id}-detail`}>
                      <TableCell colSpan={7} className="bg-muted/20">
                        <div className="p-2 space-y-2">
                          <div className="text-xs">
                            <p><strong>Client:</strong> {r.clientName} ({r.clientEmail || r.clientPhone})</p>
                            <p><strong>Facture:</strong> {r.factureReference} | <strong>Échéance:</strong> {new Date(r.dateEcheance).toLocaleDateString('fr-FR')} | <strong>Retard:</strong> {r.joursRetard} jours</p>
                            <p><strong>Frais additionnels:</strong> {r.fraisAdditionnels.toLocaleString()} DZD</p>
                          </div>
                          <div className="text-xs bg-card p-2 rounded border">
                            <pre className="whitespace-pre-wrap font-sans">{genererTemplateRelance(r)}</pre>
                          </div>
                          {r.historique.length > 0 && (
                            <div className="text-xs">
                              <strong>Historique:</strong>
                              {r.historique.map((h, i) => (
                                <p key={i} className="text-muted-foreground">{new Date(h.date).toLocaleString('fr-FR')} - {h.action}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </>
              ))}
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Aucune relance trouvée. Cliquez sur "Générer les relances".</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
