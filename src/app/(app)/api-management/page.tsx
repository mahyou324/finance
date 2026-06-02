'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, KeyRound, Webhook, Plus, Trash2, Copy, Eye, EyeOff, RefreshCw, CheckCircle2, ExternalLink } from 'lucide-react';
import { createAPIToken, getAllTokens, revokeToken, createWebhook, getAllWebhooks, deleteWebhook, API_EVENTS, type APIToken, type WebhookConfig } from '@/lib/api-public';

export default function ApiManagementPage() {
  const { toast } = useToast();
  const [tokens, setTokens] = useState<APIToken[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [showToken, setShowToken] = useState(false);
  const [showWebhook, setShowWebhook] = useState(false);
  const [newTokenName, setNewTokenName] = useState('');
  const [newTokenPerms, setNewTokenPerms] = useState('read');
  const [newWhName, setNewWhName] = useState('');
  const [newWhUrl, setNewWhUrl] = useState('');
  const [newWhEvents, setNewWhEvents] = useState<string[]>(['invoice.created']);
  const [lastCreatedToken, setLastCreatedToken] = useState<string | null>(null);

  const refresh = () => { setTokens(getAllTokens()); setWebhooks(getAllWebhooks()); setLoading(false); };
  useEffect(() => { refresh(); window.addEventListener('forsa-db-changed', refresh); return () => window.removeEventListener('forsa-db-changed', refresh); }, []);

  const handleCreateToken = () => {
    if (!newTokenName.trim()) { toast({ variant: 'destructive', title: 'Nom requis' }); return; }
    const t = createAPIToken({ name: newTokenName, permissions: newTokenPerms.split(','), expiresInDays: 365 });
    setLastCreatedToken(t.token); refresh(); setShowToken(false); setNewTokenName('');
    toast({ title: 'Token créé', description: 'Copiez-le maintenant — il ne sera plus affiché' });
  };

  const handleCreateWebhook = () => {
    if (!newWhName.trim() || !newWhUrl.trim()) { toast({ variant: 'destructive', title: 'Champs requis' }); return; }
    createWebhook({ name: newWhName, url: newWhUrl, events: newWhEvents });
    refresh(); setShowWebhook(false); setNewWhName(''); setNewWhUrl(''); setNewWhEvents(['invoice.created']);
    toast({ title: 'Webhook créé' });
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-3xl font-bold font-headline tracking-tight">API & Webhooks</h1><p className="text-muted-foreground text-sm">Gérez vos tokens d'accès et intégrations externes</p></div>

      <Tabs defaultValue="tokens" className="w-full">
        <TabsList className="grid grid-cols-2 max-w-[300px]">
          <TabsTrigger value="tokens"><KeyRound className="h-4 w-4 mr-2" />Tokens</TabsTrigger>
          <TabsTrigger value="webhooks"><Webhook className="h-4 w-4 mr-2" />Webhooks</TabsTrigger>
        </TabsList>

        <TabsContent value="tokens" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={showToken} onOpenChange={v => { setShowToken(v); if (!v) setLastCreatedToken(null); }}>
              <DialogTrigger asChild><Button size="sm"><Plus className="h-3 w-3 mr-1" />Nouveau Token</Button></DialogTrigger>
              <DialogContent><DialogHeader><DialogTitle>Créer un Token API</DialogTitle></DialogHeader>
                {lastCreatedToken ? (
                  <div className="space-y-3">
                    <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded">
                      <p className="text-xs font-medium mb-1">Token créé ! Copiez-le maintenant :</p>
                      <code className="text-[9px] bg-background p-2 rounded block break-all font-mono">{lastCreatedToken}</code>
                    </div>
                    <DialogFooter><Button size="sm" onClick={() => { navigator.clipboard.writeText(lastCreatedToken); toast({ title: 'Copié !' }); }}><Copy className="h-3 w-3 mr-1" />Copier</Button></DialogFooter>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div><Label className="text-xs">Nom</Label><Input className="h-9 text-xs" value={newTokenName} onChange={e => setNewTokenName(e.target.value)} placeholder="Mon application" /></div>
                    <div><Label className="text-xs">Permissions</Label><Select value={newTokenPerms} onValueChange={setNewTokenPerms}><SelectTrigger className="h-9"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="read">Lecture seule</SelectItem><SelectItem value="read,write">Lecture & Écriture</SelectItem><SelectItem value="admin">Administration</SelectItem></SelectContent></Select></div>
                    <DialogFooter><Button size="sm" onClick={handleCreateToken}><KeyRound className="h-3 w-3 mr-1" />Générer</Button></DialogFooter>
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </div>

          {tokens.length === 0 ? (
            <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><KeyRound className="h-8 w-8 mx-auto mb-2 opacity-30" />Aucun token API</CardContent></Card>
          ) : tokens.map(t => (
            <Card key={t.id} className="border-primary/10">
              <CardContent className="p-3 flex items-center gap-3">
                <div className="p-1.5 rounded bg-muted/30"><KeyRound className="h-4 w-4 text-primary" /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><span className="text-xs font-medium">{t.name}</span><Badge className={t.isActive ? 'bg-green-500/15 text-green-500 text-[8px]' : 'bg-red-500/15 text-red-500 text-[8px]'}>{t.isActive ? 'Actif' : 'Révoqué'}</Badge><Badge variant="outline" className="text-[8px]">{t.permissions.join(', ')}</Badge></div>
                  <p className="text-[8px] text-muted-foreground font-mono">{t.token.slice(0, 20)}... · Créé le {new Date(t.createdAt).toLocaleDateString('fr-FR')} · {t.lastUsed ? `Dernier usage: ${new Date(t.lastUsed).toLocaleDateString('fr-FR')}` : 'Jamais utilisé'}</p>
                </div>
                <Button variant="ghost" size="sm" className="h-7 text-red-500" onClick={() => { revokeToken(t.id); refresh(); toast({ title: 'Token révoqué' }); }}><Trash2 className="h-3 w-3" /></Button>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="webhooks" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={showWebhook} onOpenChange={setShowWebhook}>
              <DialogTrigger asChild><Button size="sm"><Plus className="h-3 w-3 mr-1" />Nouveau Webhook</Button></DialogTrigger>
              <DialogContent><DialogHeader><DialogTitle>Créer un Webhook</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label className="text-xs">Nom</Label><Input className="h-9 text-xs" value={newWhName} onChange={e => setNewWhName(e.target.value)} /></div>
                  <div><Label className="text-xs">URL</Label><Input className="h-9 text-xs" value={newWhUrl} onChange={e => setNewWhUrl(e.target.value)} placeholder="https://..." /></div>
                  <div><Label className="text-xs">Événements</Label><div className="flex flex-wrap gap-1">{[...API_EVENTS].slice(0, 8).map(e => <Badge key={e} className={`cursor-pointer text-[8px] ${newWhEvents.includes(e) ? 'bg-primary/20 text-primary' : 'bg-muted/30'}`} onClick={() => setNewWhEvents(prev => prev.includes(e) ? prev.filter(x => x !== e) : [...prev, e])}>{e}</Badge>)}</div></div>
                </div>
                <DialogFooter><Button size="sm" onClick={handleCreateWebhook}><Webhook className="h-3 w-3 mr-1" />Créer</Button></DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {webhooks.length === 0 ? (
            <Card><CardContent className="p-6 text-center text-xs text-muted-foreground"><Webhook className="h-8 w-8 mx-auto mb-2 opacity-30" />Aucun webhook configuré</CardContent></Card>
          ) : webhooks.map(w => (
            <Card key={w.id} className="border-primary/10">
              <CardContent className="p-3 flex items-center gap-3">
                <div className="p-1.5 rounded bg-muted/30"><Webhook className="h-4 w-4 text-primary" /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><span className="text-xs font-medium">{w.name}</span><Badge className={w.isActive ? 'bg-green-500/15 text-green-500 text-[8px]' : 'bg-red-500/15 text-red-500 text-[8px]'}>{w.isActive ? 'Actif' : 'Inactif'}</Badge></div>
                  <p className="text-[9px] text-muted-foreground">{w.url} · {w.events.length} événements · {w.lastTriggered ? `Dernier: ${new Date(w.lastTriggered).toLocaleString('fr-FR')}` : 'Jamais déclenché'}</p>
                  <div className="flex gap-1 mt-0.5">{w.events.map(e => <Badge key={e} variant="outline" className="text-[7px]">{e}</Badge>)}</div>
                </div>
                <Button variant="ghost" size="sm" className="h-7 text-red-500" onClick={() => { deleteWebhook(w.id); refresh(); toast({ title: 'Webhook supprimé' }); }}><Trash2 className="h-3 w-3" /></Button>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
