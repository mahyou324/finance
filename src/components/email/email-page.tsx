'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Mail, Send, FileText, Plus, History, Settings, Eye, Pencil, Trash2, CheckCircle, AlertCircle,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  getTemplates, saveTemplate, updateTemplate, deleteTemplate, sendEmail, getLogs,
  renderTemplate, type EmailTemplate,
} from '@/lib/email';

export default function EmailPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [tab, setTab] = useState('composer');
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [selectedTpl, setSelectedTpl] = useState<string>('');
  const [preview, setPreview] = useState<{ subject: string; body: string } | null>(null);
  const [editTpl, setEditTpl] = useState<EmailTemplate | null>(null);

  const load = () => { setTemplates(getTemplates()); setLogs(getLogs()); };
  useEffect(() => { load(); window.addEventListener('forsa-db-changed', load); return () => window.removeEventListener('forsa-db-changed', load); }, []);

  const recentLogs = useMemo(() => logs.slice(0, 50), [logs]);
  const templatesByCategory = useMemo(() => {
    const grouped: Record<string, EmailTemplate[]> = {};
    for (const t of templates) {
      if (!grouped[t.category]) grouped[t.category] = [];
      grouped[t.category].push(t);
    }
    return grouped;
  }, [templates]);

  const handleTemplateSelect = (tplId: string) => {
    setSelectedTpl(tplId);
    const tpl = templates.find(t => t.id === tplId);
    if (tpl) {
      setComposeSubject(tpl.subject);
      setComposeBody(tpl.body);
    }
  };

  const handlePreview = () => {
    const tpl = templates.find(t => t.id === selectedTpl);
    if (!tpl) { setPreview({ subject: composeSubject, body: composeBody }); return; }
    setPreview(renderTemplate(tpl, { client: '[Client]', numero: '[NUM-001]', montant: '150 000 DA', echeance: '30/06/2025', societe: 'Forsa', validite: '30 jours' }));
  };

  const handleSend = () => {
    if (!composeTo || !composeSubject) { toast({ variant: 'destructive', title: 'Destinataire et sujet requis' }); return; }
    sendEmail(composeTo, composeSubject, composeBody, selectedTpl || undefined);
    toast({ title: 'Email envoyé' });
    setComposeTo(''); setComposeSubject(''); setComposeBody(''); setSelectedTpl('');
    load();
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl font-bold">Email intégré</h1><p className="text-[11px] text-muted-foreground mt-0.5">Templates, envoi factures, relances</p></div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-3 max-w-[400px]">
          <TabsTrigger value="composer" className="text-xs"><Mail className="mr-1.5 h-3.5 w-3.5" />Composer</TabsTrigger>
          <TabsTrigger value="templates" className="text-xs"><FileText className="mr-1.5 h-3.5 w-3.5" />Templates</TabsTrigger>
          <TabsTrigger value="historique" className="text-xs"><History className="mr-1.5 h-3.5 w-3.5" />Historique</TabsTrigger>
        </TabsList>

        <TabsContent value="composer" className="mt-4">
          <Card>
            <CardHeader className="pb-2 px-4 pt-3"><CardTitle className="text-xs font-semibold uppercase">Nouvel email</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[11px]">Template</Label>
                <Select value={selectedTpl} onValueChange={handleTemplateSelect}>
                  <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="Sélectionner un template" /></SelectTrigger>
                  <SelectContent>
                    {templates.map(t => <SelectItem key={t.id} value={t.id} className="text-xs">{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label className="text-[11px]">Destinataire</Label><Input value={composeTo} onChange={e => setComposeTo(e.target.value)} placeholder="email@example.com" className="h-7 text-xs" /></div>
              <div className="space-y-1.5"><Label className="text-[11px]">Sujet</Label><Input value={composeSubject} onChange={e => setComposeSubject(e.target.value)} placeholder="Sujet" className="h-7 text-xs" /></div>
              <div className="space-y-1.5"><Label className="text-[11px]">Corps</Label><Textarea value={composeBody} onChange={e => setComposeBody(e.target.value)} rows={8} className="text-xs" placeholder="Contenu de l'email..." /></div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={handlePreview} className="h-7 text-[11px]"><Eye className="mr-1 h-3 w-3" />Aperçu</Button>
                <Button size="sm" onClick={handleSend} className="h-7 text-[11px]" disabled={!composeTo}><Send className="mr-1 h-3 w-3" />Envoyer</Button>
              </div>
              {preview && (
                <div className="p-3 rounded-lg bg-muted/20 space-y-1">
                  <p className="text-[11px] font-semibold">Sujet: {preview.subject}</p>
                  <p className="text-[11px] whitespace-pre-wrap">{preview.body}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="mt-4 space-y-4">
          <Dialog>
            <DialogTrigger asChild><Button size="sm" className="h-7 text-[11px] px-2.5"><Plus className="mr-1 h-3 w-3" />Nouveau template</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nouveau template</DialogTitle></DialogHeader>
              <div className="space-y-3 py-2">
                <div className="space-y-1.5"><Label>Nom</Label><Input id="tpl-name" className="h-7 text-xs" /></div>
                <div className="space-y-1.5"><Label>Catégorie</Label>
                  <Select><SelectTrigger className="h-7 text-xs"><SelectValue placeholder="Catégorie" /></SelectTrigger>
                    <SelectContent>
                      {['facture', 'relance', 'devis', 'general', 'paie'].map(c => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button size="sm" onClick={() => {
                  const name = (document.getElementById('tpl-name') as HTMLInputElement)?.value;
                  if (!name) return;
                  saveTemplate({ name, subject: 'Nouveau sujet', body: 'Contenu...', category: 'general', variables: [] });
                  toast({ title: 'Template créé' }); load();
                }} className="w-full h-7 text-xs">Créer</Button>
              </div>
            </DialogContent>
          </Dialog>

          {templates.map(tpl => (
            <Card key={tpl.id}>
              <CardHeader className="pb-1 px-4 pt-3 flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xs font-semibold">{tpl.name}</CardTitle>
                  <Badge variant="secondary" className="text-[8px] h-3.5 px-1">{tpl.category}</Badge>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setEditTpl(editTpl?.id === tpl.id ? null : tpl)}><Pencil className="h-3 w-3" /></Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => { deleteTemplate(tpl.id); toast({ title: 'Template supprimé' }); load(); }}><Trash2 className="h-3 w-3" /></Button>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                {editTpl?.id === tpl.id ? (
                  <div className="space-y-2">
                    <Input value={editTpl.subject} onChange={e => setEditTpl({ ...editTpl, subject: e.target.value })} className="h-7 text-xs" />
                    <Textarea value={editTpl.body} onChange={e => setEditTpl({ ...editTpl, body: e.target.value })} rows={4} className="text-xs" />
                    <Button size="sm" onClick={() => { updateTemplate(tpl.id, { subject: editTpl.subject, body: editTpl.body }); toast({ title: 'Template mis à jour' }); setEditTpl(null); load(); }} className="h-6 text-[10px]">Enregistrer</Button>
                  </div>
                ) : (
                  <div>
                    <p className="text-[11px] font-medium">Sujet: {tpl.subject}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2">{tpl.body}</p>
                    {tpl.variables.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {tpl.variables.map(v => <Badge key={v} variant="outline" className="text-[8px] h-3.5 px-1">{`{{${v}}}`}</Badge>)}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="historique" className="mt-4">
          <Card>
            <CardHeader className="pb-1 px-4 pt-3"><CardTitle className="text-xs font-semibold uppercase">Emails envoyés</CardTitle></CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {recentLogs.map(log => (
                  <div key={log.id} className="flex items-center justify-between px-4 py-2 hover:bg-muted/20">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {log.status === 'sent' ? <CheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" /> : <AlertCircle className="h-3.5 w-3.5 text-destructive shrink-0" />}
                      <div className="min-w-0"><p className="text-xs font-medium truncate">{log.subject}</p><p className="text-[10px] text-muted-foreground">{log.to}</p></div>
                    </div>
                    <span className="text-[10px] text-muted-foreground shrink-0">{new Date(log.sentAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                ))}
                {logs.length === 0 && <p className="text-xs text-muted-foreground text-center py-8">Aucun email envoyé</p>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
