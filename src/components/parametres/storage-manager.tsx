'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { getStorageType, getStorageAdapter, isEncryptionEnabled, setEncryptionEnabled, migrateToIndexedDB } from '@/lib/storage/factory';
import { getDatabaseSize } from '@/lib/crypto';
import { exportBackup, importBackup, exportEncryptedBackup, scheduleAutoBackup } from '@/lib/backup';
import { checkStorageCapacity, recoverFromIndexedDB } from '@/lib/database';
import { Database, Download, Upload, Shield, AlertTriangle, HardDrive, RefreshCw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export function StorageManager() {
  const { toast } = useToast();
  const [stats, setStats] = useState({ used: 0, total: 0, tables: 0, records: 0 });
  const [storageType, setStorageType] = useState('localStorage');
  const [encrypted, setEncrypted] = useState(false);
  const [capacity, setCapacity] = useState({ ok: true, usedPercent: 0, remaining: 0, total: 0 });
  const [importPassword, setImportPassword] = useState('');
  const [exportPassword, setExportPassword] = useState('');
  const [importing, setImporting] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [autoBackup, setAutoBackup] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const adapter = getStorageAdapter();
      const s = await adapter.getStats();
      setStats(s);
      setStorageType(getStorageType());
      setEncrypted(isEncryptionEnabled());
      setCapacity(checkStorageCapacity());
    } catch {}
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  const handleExport = useCallback(() => {
    try {
      const { blob, filename } = exportBackup('');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: 'Sauvegarde exportée', description: filename });
    } catch (e) {
      toast({ title: 'Erreur export', description: String(e), variant: 'destructive' });
    }
  }, [toast]);

  const handleExportEncrypted = useCallback(async () => {
    if (!exportPassword) {
      toast({ title: 'Mot de passe requis', variant: 'destructive' });
      return;
    }
    try {
      const { blob, filename } = await exportEncryptedBackup(exportPassword);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: 'Sauvegarde chiffrée exportée' });
    } catch (e) {
      toast({ title: 'Erreur export chiffré', description: String(e), variant: 'destructive' });
    }
  }, [exportPassword, toast]);

  const handleImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const pw = importPassword || undefined;
      const result = await importBackup(file, pw);
      toast({ title: 'Sauvegarde importée', description: `${result.tables} tables, ${result.records} enregistrements` });
      loadStats();
      window.dispatchEvent(new CustomEvent('forsa-db-changed', { detail: { event: 'import', table: '*' } }));
    } catch (e: any) {
      toast({ title: 'Erreur import', description: e.message, variant: 'destructive' });
    }
    setImporting(false);
    e.target.value = '';
  }, [importPassword, toast, loadStats]);

  const handleRecover = useCallback(async () => {
    setRecovering(true);
    const ok = await recoverFromIndexedDB();
    if (ok) {
      toast({ title: 'Données récupérées depuis IndexedDB' });
      loadStats();
    } else {
      toast({ title: 'Aucune données à récupérer', description: 'IndexedDB est vide ou indisponible' });
    }
    setRecovering(false);
  }, [toast, loadStats]);

  const handleMigrate = useCallback(async () => {
    try {
      const ok = await migrateToIndexedDB();
      if (ok) {
        toast({ title: 'Migration vers IndexedDB réussie' });
        loadStats();
      } else {
        toast({ title: 'Échec de la migration', variant: 'destructive' });
      }
    } catch (e) {
      toast({ title: 'Erreur migration', description: String(e), variant: 'destructive' });
    }
  }, [toast, loadStats]);

  const handleToggleEncryption = useCallback(async (enabled: boolean) => {
    try {
      setEncryptionEnabled(enabled);
      setEncrypted(enabled);
      toast({ title: enabled ? 'Chiffrement activé' : 'Chiffrement désactivé' });
    } catch (e) {
      toast({ title: 'Erreur', description: String(e), variant: 'destructive' });
    }
  }, [toast]);

  const handleToggleAutoBackup = useCallback((enabled: boolean) => {
    setAutoBackup(enabled);
    if (enabled) {
      const stop = scheduleAutoBackup(3600000);
      localStorage.setItem('forsa_auto_backup', 'true');
      toast({ title: 'Sauvegarde auto activée (toutes les heures)' });
    } else {
      const stop = scheduleAutoBackup(false);
      localStorage.removeItem('forsa_auto_backup');
      toast({ title: 'Sauvegarde auto désactivée' });
    }
  }, [toast]);

  const usedMB = (stats.used / (1024 * 1024)).toFixed(1);
  const totalMB = (stats.total / (1024 * 1024)).toFixed(1);
  const capacityPercent = Math.min((stats.used / stats.total) * 100, 100);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            Stockage
          </CardTitle>
          <CardDescription>Type: {storageType === 'indexedDB' ? 'IndexedDB (recommandé)' : 'localStorage'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span>Utilisé: {usedMB} Mo / {totalMB} Mo</span>
              <span>{stats.records} enregistrements dans {stats.tables} tables</span>
            </div>
            <Progress value={capacityPercent} className={capacityPercent > 80 ? 'bg-red-200' : ''} />
            {!capacity.ok && (
              <div className="flex items-center gap-2 mt-2 text-amber-600 text-sm">
                <AlertTriangle className="h-4 w-4" />
                Capacité faible ({capacity.usedPercent}%) — migrez vers IndexedDB
              </div>
            )}
          </div>

          {storageType !== 'indexedDB' && (
            <Button onClick={handleMigrate} variant="outline" className="w-full">
              <Database className="mr-2 h-4 w-4" />
              Migrer vers IndexedDB (plus grande capacité)
            </Button>
          )}

          {storageType === 'indexedDB' && (
            <Button onClick={handleRecover} variant="outline" className="w-full" disabled={recovering}>
              <RefreshCw className={`mr-2 h-4 w-4 ${recovering ? 'animate-spin' : ''}`} />
              Récupérer depuis IndexedDB (si localStorage vidé)
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Chiffrement
          </CardTitle>
          <CardDescription>Chiffre automatiquement les données sensibles (employés, salaires, comptes bancaires)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <Label htmlFor="encryption-toggle">Chiffrement au repos AES-256-GCM</Label>
            <Switch id="encryption-toggle" checked={encrypted} onCheckedChange={handleToggleEncryption} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Sauvegarde
          </CardTitle>
          <CardDescription>Exportez ou importez vos données</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Sauvegarde automatique (toutes les heures)</Label>
            <Switch checked={autoBackup} onCheckedChange={handleToggleAutoBackup} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Button onClick={handleExport} variant="outline" className="w-full">
                <Download className="mr-2 h-4 w-4" />
                Export JSON
              </Button>
            </div>
            <div className="space-y-2">
              <Label htmlFor="export-pw">Mot de passe (optionnel)</Label>
              <div className="flex gap-2">
                <Input id="export-pw" type="password" value={exportPassword} onChange={e => setExportPassword(e.target.value)} placeholder="Mot de passe" />
                <Button onClick={handleExportEncrypted} variant="outline" disabled={!exportPassword}>
                  <Shield className="mr-2 h-4 w-4" />
                  Export chiffré
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="import-pw">Mot de passe (si chiffré)</Label>
            <div className="flex gap-2">
              <Input id="import-pw" type="password" value={importPassword} onChange={e => setImportPassword(e.target.value)} placeholder="Mot de passe" />
              <Button variant="outline" className="relative" disabled={importing}>
                <Upload className="mr-2 h-4 w-4" />
                Importer
                <input type="file" accept=".json,.ffb,.ffb.enc" onChange={handleImport} className="absolute inset-0 opacity-0 cursor-pointer" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
