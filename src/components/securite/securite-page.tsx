'use client';

import { useState, useEffect } from 'react';
import { exportBackup, exportEncryptedBackup, importBackup, getBackupHistory, scheduleAutoBackup } from '@/lib/backup';
import { getDatabaseSize } from '@/lib/crypto';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Loader2, Shield, Download, Upload, Lock, Clock, HardDrive, AlertTriangle, History, Search, Trash2, Eye, EyeOff, Smartphone, KeyRound, LogOut, QrCode, CheckCircle2, XCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getAuditLogs, getAuditStats, clearAuditLogs, getAuditLogsFiltered, type AuditEntry } from '@/lib/audit-trail';
import { TAX_CONFIG } from '@/lib/config';
import { apiClient } from '@/lib/api-client';

const ACTION_LABELS: Record<string, string> = { create: 'Création', update: 'Modification', delete: 'Suppression', login: 'Connexion', logout: 'Déconnexion', export: 'Export', import: 'Import', backup: 'Sauvegarde', restore: 'Restauration', settings_change: 'Paramètres' };
const ACTION_COLORS: Record<string, string> = { create: 'bg-green-500/15 text-green-500', update: 'bg-blue-500/15 text-blue-500', delete: 'bg-red-500/15 text-red-500', login: 'bg-emerald-500/15 text-emerald-500', logout: 'bg-gray-500/15 text-gray-500', export: 'bg-purple-500/15 text-purple-500', import: 'bg-amber-500/15 text-amber-500', backup: 'bg-cyan-500/15 text-cyan-500', restore: 'bg-orange-500/15 text-orange-500', settings_change: 'bg-pink-500/15 text-pink-500' };

export default function SecuritePage() {
  const [password, setPassword] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPassword, setImportPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [autoBackup, setAutoBackup] = useState(false);
  const { toast } = useToast();

  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [auditStats, setAuditStats] = useState<any>(null);
  const [auditFilter, setAuditFilter] = useState({ action: '', tableName: '', search: '', limit: 100 });
  const [showAuditDetails, setShowAuditDetails] = useState<string | null>(null);

  // 2FA state
  const [tfaEnabled, setTfaEnabled] = useState(false);
  const [tfaLoading, setTfaLoading] = useState(false);
  const [tfaSecret, setTfaSecret] = useState<string | null>(null);
  const [tfaQrUrl, setTfaQrUrl] = useState<string | null>(null);
  const [tfaVerifyCode, setTfaVerifyCode] = useState('');
  const [tfaSetupMode, setTfaSetupMode] = useState(false);
  const [tfaDisablePassword, setTfaDisablePassword] = useState('');

  const refreshAudit = async () => { setAuditLogs(await getAuditLogsFiltered(auditFilter)); setAuditStats(await getAuditStats()); };
  useEffect(() => { refreshAudit(); window.addEventListener('forsa-db-changed', refreshAudit); return () => window.removeEventListener('forsa-db-changed', refreshAudit); }, [auditFilter]);

  // Load 2FA status
  useEffect(() => {
    apiClient.check2FAStatus().then(status => {
      if (status) setTfaEnabled(status.enabled);
    }).catch(() => {});
  }, []);

  const handleExport = async (encrypted: boolean) => {
    setLoading(true);
    try {
      if (encrypted && !password) { toast({ variant: 'destructive', title: 'Erreur', description: 'Veuillez entrer un mot de passe' }); return; }
      const result = encrypted ? await exportEncryptedBackup(password) : exportBackup('');
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement('a'); a.href = url; a.download = result.filename; a.click();
      URL.revokeObjectURL(url);
      toast({ title: encrypted ? 'Export chiffré réussi' : 'Export réussi', description: `Fichier: ${result.filename}` });
    } catch (e: any) { toast({ variant: 'destructive', title: 'Erreur', description: e.message }); }
    finally { setLoading(false); }
  };

  const handleImport = async () => {
    if (!importFile) { toast({ variant: 'destructive', title: 'Erreur', description: 'Sélectionnez un fichier' }); return; }
    setLoading(true);
    try {
      await importBackup(importFile, importPassword || undefined);
      toast({ title: 'Import réussi', description: 'Données restaurées' });
    } catch (e: any) { toast({ variant: 'destructive', title: 'Erreur import', description: e.message }); }
    finally { setLoading(false); }
  };

  const handleSetup2FA = async () => {
    setTfaLoading(true);
    try {
      const result = await apiClient.setup2FA();
      if (result) {
        setTfaSecret(result.secret);
        setTfaQrUrl(result.qr_code);
        setTfaSetupMode(true);
      }
    } catch { toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible de configurer 2FA' }); }
    finally { setTfaLoading(false); }
  };

  const handleVerify2FA = async () => {
    if (!tfaVerifyCode) return;
    setTfaLoading(true);
    try {
      const ok = await apiClient.verify2FA(tfaVerifyCode);
      if (ok) {
        setTfaEnabled(true);
        setTfaSetupMode(false);
        setTfaSecret(null);
        setTfaQrUrl(null);
        setTfaVerifyCode('');
        toast({ title: '2FA activé', description: 'Authentification à deux facteurs activée avec succès' });
      } else {
        toast({ variant: 'destructive', title: 'Code invalide', description: 'Vérifiez le code et l\'heure de votre appareil' });
      }
    } catch { toast({ variant: 'destructive', title: 'Erreur', description: 'Échec de la vérification' }); }
    finally { setTfaLoading(false); }
  };

  const handleDisable2FA = async () => {
    if (!tfaDisablePassword) { toast({ variant: 'destructive', title: 'Erreur', description: 'Mot de passe requis' }); return; }
    setTfaLoading(true);
    try {
      const ok = await apiClient.disable2FA(tfaDisablePassword);
      if (ok) {
        setTfaEnabled(false);
        setTfaDisablePassword('');
        toast({ title: '2FA désactivé' });
      } else {
        toast({ variant: 'destructive', title: 'Erreur', description: 'Mot de passe incorrect' });
      }
    } catch { toast({ variant: 'destructive', title: 'Erreur', description: 'Échec de la désactivation' }); }
    finally { setTfaLoading(false); }
  };

  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-3xl font-bold font-headline tracking-tight">Sécurité & Audit</h1></div>
      <Tabs defaultValue="audit" className="w-full">
        <TabsList className="grid w-full grid-cols-4 max-w-[700px]">
          <TabsTrigger value="audit"><History className="h-4 w-4 mr-2" />Audit Trail</TabsTrigger>
          <TabsTrigger value="backup"><HardDrive className="h-4 w-4 mr-2" />Sauvegardes</TabsTrigger>
          <TabsTrigger value="sessions"><LogOut className="h-4 w-4 mr-2" />Sessions</TabsTrigger>
          <TabsTrigger value="mfa"><Shield className="h-4 w-4 mr-2" />Sécurité</TabsTrigger>
        </TabsList>

        {/* AUDIT TRAIL */}
        <TabsContent value="audit" className="space-y-4">
          <Card className="border-primary/10">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><CardTitle className="text-sm font-headline">Journal d'Audit</CardTitle><CardDescription className="text-[10px]">{auditStats?.total || 0} entrées · {auditStats?.last24h || 0} dernières 24h</CardDescription></div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setAuditFilter({ action: '', tableName: '', search: '', limit: 100 }); }}><Eye className="h-3 w-3 mr-1" />Tout</Button>
                  <Button variant="outline" size="sm" className="text-red-500" onClick={() => { clearAuditLogs(); refreshAudit(); toast({ title: 'Logs effacés' }); }}><Trash2 className="h-3 w-3 mr-1" />Effacer</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {auditStats && (
                <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-4">
                  {Object.entries(ACTION_LABELS).map(([key, label]) => (
                    <div key={key} className="bg-muted/30 rounded p-2 text-center cursor-pointer hover:bg-muted/50" onClick={() => setAuditFilter({ ...auditFilter, action: auditFilter.action === key ? '' : key })}>
                      <p className={`text-xs font-bold ${auditFilter.action === key ? 'text-primary' : ''}`}>{(auditStats.byAction as any)[key] || 0}</p>
                      <p className="text-[8px] text-muted-foreground">{label}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 mb-4">
                <div className="flex-1 min-w-[150px]"><Input placeholder="Rechercher..." className="h-8 text-xs" value={auditFilter.search} onChange={e => setAuditFilter({ ...auditFilter, search: e.target.value })} /></div>
                <Select value={auditFilter.tableName} onValueChange={v => setAuditFilter({ ...auditFilter, tableName: v })}>
                  <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Table" /></SelectTrigger>
                  <SelectContent>{['employees','products','invoices','clients','suppliers','journal_entries','users','companies'].map(t => <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={auditFilter.limit.toString()} onValueChange={v => setAuditFilter({ ...auditFilter, limit: parseInt(v) })}>
                  <SelectTrigger className="h-8 w-24 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="50">50</SelectItem><SelectItem value="100">100</SelectItem><SelectItem value="200">200</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1 max-h-[500px] overflow-y-auto">
                {auditLogs.length === 0 ? <p className="text-xs text-muted-foreground text-center py-4">Aucune entrée d'audit</p> :
                  auditLogs.map(entry => (
                    <div key={entry.id} className="flex items-start gap-2 p-2 rounded hover:bg-muted/30 cursor-pointer text-xs" onClick={() => setShowAuditDetails(showAuditDetails === entry.id ? null : entry.id)}>
                      <Badge variant="outline" className={`${ACTION_COLORS[entry.action] || ''} text-[9px] px-1.5 py-0 shrink-0`}>{ACTION_LABELS[entry.action] || entry.action}</Badge>
                      <div className="flex-1 min-w-0">
                        <span className="font-medium">{entry.tableName}</span>
                        <span className="text-muted-foreground"> par {entry.userName}</span>
                        <span className="text-muted-foreground ml-2">{new Date(entry.createdAt).toLocaleString('fr-FR')}</span>
                        {showAuditDetails === entry.id && Object.keys(entry.changes).length > 0 && (
                          <div className="mt-1 p-2 bg-muted/20 rounded text-[9px] font-mono">
                            {Object.entries(entry.changes).slice(0, 5).map(([k, v]) => (
                              <div key={k}>{k}: {typeof v?.from !== 'undefined' ? JSON.stringify(v.from).slice(0, 50) : '—'} → {typeof v?.to !== 'undefined' ? JSON.stringify(v.to).slice(0, 50) : '—'}</div>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="text-[9px] text-muted-foreground shrink-0">{new Date(entry.createdAt).toLocaleTimeString('fr-FR')}</span>
                    </div>
                  ))
                }
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* BACKUPS */}
        <TabsContent value="backup" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="border-primary/10">
              <CardHeader><CardTitle className="text-sm font-headline"><Download className="h-4 w-4 mr-2 inline" />Exporter</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full" size="sm" onClick={() => handleExport(false)} disabled={loading}>{loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}Export Standard</Button>
                <div className="space-y-2">
                  <Label className="text-xs">Mot de passe chiffrement</Label>
                  <div className="flex gap-2"><Input type="password" className="h-8 text-xs" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mot de passe" /><Button size="sm" onClick={() => handleExport(true)} disabled={loading || !password}><Lock className="h-3 w-3 mr-1" />Chiffré</Button></div>
                </div>
              </CardContent>
            </Card>
            <Card className="border-primary/10">
              <CardHeader><CardTitle className="text-sm font-headline"><Upload className="h-4 w-4 mr-2 inline" />Importer</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Input type="file" accept=".json" className="h-8 text-xs" onChange={e => setImportFile(e.target.files?.[0] || null)} />
                <Input type="password" className="h-8 text-xs" value={importPassword} onChange={e => setImportPassword(e.target.value)} placeholder="Mot de passe (si chiffré)" />
                <Button className="w-full" size="sm" variant="outline" onClick={handleImport} disabled={loading || !importFile}><Upload className="h-4 w-4 mr-2" />Restaurer</Button>
              </CardContent>
            </Card>
          </div>
          <Card className="border-primary/10">
            <CardHeader><CardTitle className="text-sm font-headline"><Clock className="h-4 w-4 mr-2 inline" />Sauvegarde Automatique</CardTitle></CardHeader>
            <CardContent className="flex items-center gap-3"><Switch checked={autoBackup} onCheckedChange={v => { setAutoBackup(v); scheduleAutoBackup(v); toast({ title: v ? 'Auto-sauvegarde activée' : 'Auto-sauvegarde désactivée' }); }} /><Label className="text-xs">Sauvegarde automatique quotidienne</Label></CardContent>
          </Card>
        </TabsContent>

        {/* SESSIONS */}
        <TabsContent value="sessions" className="space-y-4">
          <Card className="border-primary/10">
            <CardHeader><CardTitle className="text-sm font-headline"><LogOut className="h-4 w-4 mr-2 inline" />Gestion des Sessions</CardTitle><CardDescription className="text-[10px]">Appareils connectés et sessions actives</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                <div className="flex items-center gap-3"><Smartphone className="h-4 w-4 text-primary" /><div><p className="text-xs font-medium">Appareil actuel</p><p className="text-[9px] text-muted-foreground">Session active</p></div></div>
                <Badge className="text-[9px]" variant="outline">Actif</Badge>
              </div>
              <p className="text-xs text-muted-foreground">Les sessions expirent automatiquement après 24h d'inactivité.</p>
              <Button variant="outline" size="sm" className="text-red-500"><LogOut className="h-3 w-3 mr-1" />Déconnecter tous les appareils</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SECURITY SETTINGS */}
        <TabsContent value="mfa" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="border-primary/10">
              <CardHeader><CardTitle className="text-sm font-headline"><Shield className="h-4 w-4 mr-2 inline" />Double Facteur (TOTP)</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {tfaSetupMode ? (
                  <div className="space-y-3">
                    {tfaQrUrl && (
                      <div className="flex justify-center">
                        <img src={tfaQrUrl} alt="QR Code 2FA" className="w-48 h-48 border rounded-lg" />
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground text-center">Scannez ce QR code avec Google Authenticator ou Authy</p>
                    {tfaSecret && (
                      <div className="bg-muted/30 rounded p-2 text-center">
                        <p className="text-[9px] text-muted-foreground">Ou saisissez la clé manuellement :</p>
                        <p className="text-xs font-mono mt-1 select-all break-all">{tfaSecret}</p>
                      </div>
                    )}
                    <Separator />
                    <Label className="text-xs">Code de vérification</Label>
                    <Input
                      placeholder="000000"
                      value={tfaVerifyCode}
                      onChange={e => setTfaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="text-center text-lg tracking-[0.5em] font-mono"
                      maxLength={6}
                    />
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" className="flex-1" onClick={() => setTfaSetupMode(false)}>Annuler</Button>
                      <Button size="sm" className="flex-1" onClick={handleVerify2FA} disabled={tfaLoading || tfaVerifyCode.length < 6}>
                        {tfaLoading ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <CheckCircle2 className="h-3 w-3 mr-1" />}
                        Vérifier & Activer
                      </Button>
                    </div>
                  </div>
                ) : tfaEnabled ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-green-500">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-xs font-medium">2FA activé</span>
                    </div>
                    <Separator />
                    <Label className="text-xs">Mot de passe pour désactiver</Label>
                    <Input type="password" className="h-8 text-xs" value={tfaDisablePassword} onChange={e => setTfaDisablePassword(e.target.value)} placeholder="Votre mot de passe" />
                    <Button variant="destructive" size="sm" className="w-full" onClick={handleDisable2FA} disabled={tfaLoading || !tfaDisablePassword}>
                      {tfaLoading ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <XCircle className="h-3 w-3 mr-1" />}
                      Désactiver 2FA
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">Activez l'authentification à deux facteurs (TOTP) pour renforcer la sécurité de votre compte.</p>
                    <Button onClick={handleSetup2FA} disabled={tfaLoading}>
                      {tfaLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Shield className="h-4 w-4 mr-2" />}
                      Configurer 2FA
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card className="border-primary/10">
              <CardHeader><CardTitle className="text-sm font-headline"><KeyRound className="h-4 w-4 mr-2 inline" />Chiffrement</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between"><Label className="text-xs">Chiffrement AES-256 (repos)</Label><Switch defaultChecked /></div>
                <div className="flex items-center justify-between"><Label className="text-xs">Chiffrement TLS (transport)</Label><Switch defaultChecked /></div>
                <p className="text-[9px] text-muted-foreground">Les données sont chiffrées au repos avec AES-256-GCM. Le transport API utilise TLS.</p>
              </CardContent>
            </Card>
          </div>
          <Card className="border-red-500/10">
            <CardHeader><CardTitle className="text-sm font-headline flex items-center gap-2 text-red-500"><AlertTriangle className="h-4 w-4" />Zone de Danger</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <Button variant="destructive" size="sm"><Trash2 className="h-3 w-3 mr-1" />Réinitialiser toutes les données</Button>
              <p className="text-[9px] text-muted-foreground">Cette action est irréversible. Faites une sauvegarde avant.</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
