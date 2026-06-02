'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { syncEngine } from '@/lib/sync-engine';
import type { SyncState, SyncConflict } from '@/lib/sync-engine';
import { RefreshCw, Cloud, CloudOff, AlertTriangle, CheckCircle2, Clock, Smartphone, FileDown, FileUp } from 'lucide-react';

export function SyncSettings() {
  const [state, setState] = useState<SyncState | null>(null);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [syncing, setSyncing] = useState(false);

  const refresh = useCallback(() => {
    setState(syncEngine.getState());
    setConflicts(syncEngine.getConflicts().filter(c => !c.resolved));
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const handleSync = async () => {
    setSyncing(true);
    await syncEngine.sync();
    refresh();
    setSyncing(false);
  };

  const handleResolve = (conflictId: string, resolution: 'local' | 'remote') => {
    syncEngine.resolveConflict(conflictId, resolution);
    refresh();
  };

  const lastSync = state?.lastSyncAt
    ? new Date(state.lastSyncAt).toLocaleString('fr-FR')
    : 'Jamais';

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-primary" />
            Synchronisation Cloud
          </CardTitle>
          <CardDescription>
            Synchronise tes données entre plusieurs appareils via un serveur distant.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Smartphone className="h-4 w-4" />
                Appareil
              </div>
              <p className="mt-1 font-mono text-xs">{state?.deviceId || '—'}</p>
            </div>
            <div className="rounded-lg border p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                Dernière synchro
              </div>
              <p className="mt-1 text-sm font-medium">{lastSync}</p>
            </div>
            <div className="rounded-lg border p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4" />
                Modifications en attente
              </div>
              <p className="mt-1 text-sm font-medium">{state?.pendingChanges || 0}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={handleSync} disabled={syncing}>
              <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Synchronisation...' : 'Synchroniser maintenant'}
            </Button>
            <Button variant="outline" onClick={() => { syncEngine.clearHistory(); refresh(); }}>
              Effacer l&apos;historique
            </Button>
          </div>
        </CardContent>
      </Card>

      {conflicts.length > 0 && (
        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Conflits ({conflicts.length})
            </CardTitle>
            <CardDescription>
              Des modifications simultanées ont été détectées. Choisis quelle version conserver.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="max-h-80">
              <div className="space-y-3">
                {conflicts.map((c) => (
                  <div key={c.id} className="rounded-lg border p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <Badge variant="outline">{c.table}</Badge>
                      <span className="font-mono text-xs text-muted-foreground">{c.recordId.slice(0, 12)}...</span>
                    </div>
                    <p className="mb-3 text-sm text-muted-foreground">
                      Conflit sur <strong>{c.recordId}</strong> dans <strong>{c.table}</strong>
                    </p>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleResolve(c.id, 'local')}>
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Garder local
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleResolve(c.id, 'remote')}>
                        <Cloud className="mr-1 h-3 w-3" />
                        Garder distant
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileDown className="h-5 w-5" />
            Sync par fichier (bridge hors ligne)
          </CardTitle>
          <CardDescription>
            Exportez les modifications depuis un appareil et importez-les sur un autre via fichier JSON.
            Utile quand aucun serveur cloud n&apos;est disponible.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => {
              const { blob, filename } = syncEngine.exportSyncFile();
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              a.click();
              URL.revokeObjectURL(url);
            }}>
              <FileDown className="mr-2 h-4 w-4" />
              Exporter les changements
            </Button>
            <Button variant="outline" className="relative">
              <FileUp className="mr-2 h-4 w-4" />
              Importer un fichier sync
              <input type="file" accept=".json" className="absolute inset-0 opacity-0 cursor-pointer" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const result = await syncEngine.importSyncFile(file);
                  if (result.conflicts > 0) {
                    alert(`${result.applied} changements appliqués, ${result.conflicts} conflits détectés`);
                  }
                  refresh();
                } catch (err: any) {
                  alert('Erreur: ' + err.message);
                }
                e.target.value = '';
              }} />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CloudOff className="h-5 w-5" />
            Mode hors ligne
          </CardTitle>
          <CardDescription>
            Forsa Finance fonctionne nativement hors ligne. Les modifications sont stockées localement
            et synchronisées quand la connexion est disponible.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-4">
            <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
            <p className="text-sm text-muted-foreground">
              Toutes les données sont stockées en local. Aucune connexion internet n&apos;est requise
              pour utiliser l&apos;application au quotidien.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
