'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Loader2, LogIn, LogOut, FileText, Receipt, Building, Mail, KeyRound, Eye } from 'lucide-react';
import { portalLogin, portalLogout, getPortalSession, getPortalInvoices, getPortalDocuments, getPortalSummary, type PortalSession } from '@/lib/portal';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

export default function PortalPageWrapper() {
  return <Suspense fallback={<div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div>}><PortalPageInner /></Suspense>;
}

function normalizeStatus(s: string): string {
  const map: Record<string, string> = { 'payée': 'Payée', 'en_retard': 'En retard', 'en_attente': 'En attente', 'brouillon': 'Brouillon', 'annulée': 'Annulée', 'impayée': 'Impayée', 'due': 'En attente', 'sent': 'Envoyée', 'paid': 'Payée', 'cancelled': 'Annulée', 'draft': 'Brouillon', 'émise': 'Émise', 'emise': 'Émise' };
  return map[s.toLowerCase().replace(/ /g, '_')] || s;
}

function PortalPageInner() {
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [session, setSession] = useState<PortalSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);

  const [loginForm, setLoginForm] = useState({ email: searchParams.get('email') || '', code: '' });

  useEffect(() => {
    const s = getPortalSession();
    setSession(s);
    if (s) {
      const inv = getPortalInvoices(s.entityId, s.portalType);
      setInvoices(inv);
      setDocuments(getPortalDocuments(s.entityId));
      setSummary(getPortalSummary(s.entityId, s.portalType));
    }
    setLoading(false);
  }, []);

  const handleLogin = () => {
    if (!loginForm.email.trim() || !loginForm.code.trim()) { toast({ variant: 'destructive', title: 'Champs requis' }); return; }
    const result = portalLogin(loginForm.email.trim(), loginForm.code.trim().toUpperCase());
    if (result.success && result.session) {
      setSession(result.session);
      const inv = getPortalInvoices(result.session.entityId, result.session.portalType);
      setInvoices(inv);
      setDocuments(getPortalDocuments(result.session.entityId));
      setSummary(getPortalSummary(result.session.entityId, result.session.portalType));
      toast({ title: 'Connexion réussie' });
    } else {
      toast({ variant: 'destructive', title: 'Erreur', description: result.error });
    }
  };

  const handleLogout = () => {
    portalLogout();
    setSession(null);
    setInvoices([]);
    setSummary(null);
    toast({ title: 'Déconnexion réussie' });
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 to-background p-4">
        <Card className="w-full max-w-md border-primary/10">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-2"><Building className="h-10 w-10 text-primary" /></div>
            <CardTitle className="font-headline">Portail Externe</CardTitle>
            <CardDescription>Accédez à vos documents et factures</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs"><Mail className="h-3 w-3 mr-1 inline" />Email</Label>
              <Input className="h-9 text-xs" type="email" value={loginForm.email} onChange={e => setLoginForm({ ...loginForm, email: e.target.value })} placeholder="email@entreprise.dz" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs"><KeyRound className="h-3 w-3 mr-1 inline" />Code d'accès</Label>
              <Input className="h-9 text-xs" value={loginForm.code} onChange={e => setLoginForm({ ...loginForm, code: e.target.value.toUpperCase() })} placeholder="XXXXXXXXXX" />
            </div>
            <Button className="w-full" size="sm" onClick={handleLogin}><LogIn className="h-4 w-4 mr-2" />Accéder au Portail</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/20 p-4">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold font-headline">Bienvenue, {session.entityName}</h1><p className="text-xs text-muted-foreground">{session.portalType === 'client' ? 'Portail Client' : 'Portail Fournisseur'}</p></div>
          <Button variant="outline" size="sm" onClick={handleLogout}><LogOut className="h-3 w-3 mr-1" />Déconnexion</Button>
        </div>

        {summary && (
          <div className="grid grid-cols-4 gap-3">
            <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-xl font-bold">{summary.invoiceCount}</p><p className="text-[10px] text-muted-foreground">Documents</p></CardContent></Card>
            <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-xl font-bold">{summary.totalHT.toLocaleString()} DA</p><p className="text-[10px] text-muted-foreground">Total HT</p></CardContent></Card>
            <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-xl font-bold text-amber-500">{summary.pending}</p><p className="text-[10px] text-muted-foreground">En attente</p></CardContent></Card>
            <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-xl font-bold text-green-500">{summary.paid}</p><p className="text-[10px] text-muted-foreground">Payé</p></CardContent></Card>
          </div>
        )}

        <Tabs defaultValue="invoices" className="w-full">
          <TabsList><TabsTrigger value="invoices"><Receipt className="h-4 w-4 mr-2" />Factures</TabsTrigger><TabsTrigger value="documents"><FileText className="h-4 w-4 mr-2" />Documents</TabsTrigger></TabsList>
          <TabsContent value="invoices" className="space-y-2">
            {invoices.length === 0 ? <Card><CardContent className="p-6 text-center text-xs text-muted-foreground">Aucune facture</CardContent></Card> :
              invoices.map((inv, i) => (
                <Card key={inv.id || i} className="border-primary/10">
                  <CardContent className="p-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium">{inv.reference || `FACT-${i + 1}`}</p>
                      <p className="text-[9px] text-muted-foreground">{new Date(inv.date || inv.created_at).toLocaleDateString('fr-FR')} · {inv.total_ttc?.toLocaleString() || inv.totalTTC?.toLocaleString()} DA</p>
                    </div>
                    <Badge variant="outline" className="text-[9px]">{normalizeStatus(inv.status || inv.statut || 'émise')}</Badge>
                  </CardContent>
                </Card>
              ))
            }
          </TabsContent>
          <TabsContent value="documents" className="space-y-2">
            {documents.length === 0 ? <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><Eye className="h-8 w-8 mx-auto mb-2 opacity-30" />Aucun document partagé</CardContent></Card> :
              documents.map((doc, i) => (
                <Card key={doc.id || i} className="border-primary/10">
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-primary shrink-0" />
                      <div>
                        <p className="text-xs font-medium">{doc.name || doc.titre || `Document ${i + 1}`}</p>
                        <p className="text-[9px] text-muted-foreground">{doc.type || doc.categorie || 'Document'}</p>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[9px]">{doc.status || 'disponible'}</Badge>
                  </CardContent>
                </Card>
              ))
            }
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
