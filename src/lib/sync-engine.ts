import { getStorageAdapter } from './storage/factory';
import { logger } from './logger';
import { loadTokens } from './api-client';

export interface SyncChange {
  id: string;
  table: string;
  recordId: string;
  operation: 'insert' | 'update' | 'delete';
  data: any;
  timestamp: number;
  vectorClock: Record<string, number>;
  synced: boolean;
}

export interface SyncState {
  lastSyncAt: number | null;
  deviceId: string;
  vectorClock: Record<string, number>;
  pendingChanges: number;
  conflicts: SyncConflict[];
}

export interface SyncConflict {
  id: string;
  table: string;
  recordId: string;
  localVersion: any;
  remoteVersion: any;
  resolved: boolean;
  resolution?: 'local' | 'remote' | 'merge';
  resolvedAt?: number;
}

const CHANGE_LOG_KEY = 'forsa_sync_changelog';
const CONFLICT_KEY = 'forsa_sync_conflicts';
const STATE_KEY = 'forsa_sync_state';

function generateDeviceId(): string {
  const stored = localStorage.getItem('forsa_sync_device_id');
  if (stored) return stored;
  const id = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  localStorage.setItem('forsa_sync_device_id', id);
  return id;
}

function getState(): SyncState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { logger.warn('[SYNC] Erreur lecture état', { error: String(e) }); }
  return {
    lastSyncAt: null,
    deviceId: generateDeviceId(),
    vectorClock: {},
    pendingChanges: 0,
    conflicts: [],
  };
}

function saveState(state: SyncState): void {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function getChanges(): SyncChange[] {
  try {
    const raw = localStorage.getItem(CHANGE_LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveChanges(changes: SyncChange[]): void {
  localStorage.setItem(CHANGE_LOG_KEY, JSON.stringify(changes));
}

function getConflicts(): SyncConflict[] {
  try {
    const raw = localStorage.getItem(CONFLICT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveConflicts(conflicts: SyncConflict[]): void {
  localStorage.setItem(CONFLICT_KEY, JSON.stringify(conflicts));
}

export const syncEngine = {
  getState,

  getChanges,

  getConflicts,

  /** Détecte si l'export statique (SSG) est actif — pas de serveur REST */
  isStaticExport(): boolean {
    return typeof window !== 'undefined' && window.location.origin !== 'http://localhost:9002' && !window.location.origin.includes('localhost');
  },

  /** Exporte les changements en attente + horloge vectorielle vers fichier JSON */
  exportSyncFile(): { blob: Blob; filename: string } {
    const state = getState();
    const changes = getChanges().filter(c => !c.synced);
    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      deviceId: state.deviceId,
      vectorClock: state.vectorClock,
      changes,
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const date = new Date().toISOString().split('T')[0];
    return { blob, filename: `forsa-sync-${date}.json` };
  },

  /** Importe les changements depuis un fichier (bridge offline) */
  importSyncFile(file: File): Promise<{ applied: number; conflicts: number }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const payload = JSON.parse(e.target?.result as string);
          if (!payload.version || !payload.changes) {
            throw new Error('Format de fichier sync invalide');
          }
          const adapter = getStorageAdapter();
          const localState = getState();
          const existingConflicts = getConflicts();
          let applied = 0;
          let conflicts = 0;

          for (const change of payload.changes) {
            const remoteClock = change.vectorClock || {};
            const localClock = localState.vectorClock;

            // Conflit détecté par horloge vectorielle
            const localTick = localClock[payload.deviceId] || 0;
            const remoteTick = remoteClock[payload.deviceId] || 0;
            const hasConflict = Math.abs(remoteTick - localTick) > 0 &&
              localClock[payload.deviceId] !== undefined;

            if (hasConflict) {
              const local = adapter.getRecord(change.table, change.recordId);
              if (local && local.updated_at) {
                existingConflicts.push({
                  id: `conflict_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                  table: change.table,
                  recordId: change.recordId,
                  localVersion: local,
                  remoteVersion: change.data,
                  resolved: false,
                });
                conflicts++;
                continue;
              }
            }

            // Appliquer le changement
            if (change.operation === 'delete') {
              adapter.delete(change.table, change.recordId);
            } else {
              const existing = adapter.getRecord(change.table, change.recordId);
              if (existing) {
                adapter.update(change.table, change.recordId, { ...change.data, updated_at: new Date(change.timestamp).toISOString() });
              } else {
                adapter.insert(change.table, { ...change.data, id: change.recordId });
              }
            }
            applied++;

            // Fusionner l'horloge vectorielle
            for (const [dev, tick] of Object.entries(remoteClock)) {
              localState.vectorClock[dev] = Math.max(localState.vectorClock[dev] || 0, tick as number);
            }
          }

          saveConflicts(existingConflicts);
          localState.pendingChanges = getChanges().filter(c => !c.synced).length;
          saveState(localState);

          window.dispatchEvent(new CustomEvent('forsa-db-changed', { detail: { event: 'sync-import', table: '*' } }));
          logger.info('[SYNC] Import fichier réussi', { applied, conflicts });
          resolve({ applied, conflicts });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Erreur lecture fichier'));
      reader.readAsText(file);
    });
  },

  recordChange(table: string, recordId: string, operation: 'insert' | 'update' | 'delete', data: any): void {
    const state = getState();
    state.vectorClock[state.deviceId] = (state.vectorClock[state.deviceId] || 0) + 1;
    const change: SyncChange = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      table,
      recordId,
      operation,
      data,
      timestamp: Date.now(),
      vectorClock: { ...state.vectorClock },
      synced: false,
    };
    const changes = getChanges();
    changes.push(change);
    state.pendingChanges = changes.filter(c => !c.synced).length;
    saveChanges(changes);
    saveState(state);
  },

  markSynced(changeIds: string[]): void {
    const changes = getChanges();
    for (const id of changeIds) {
      const c = changes.find(ch => ch.id === id);
      if (c) c.synced = true;
    }
    saveChanges(changes);
    const state = getState();
    state.pendingChanges = changes.filter(c => !c.synced).length;
    state.lastSyncAt = Date.now();
    saveState(state);
  },

  getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const tokens = loadTokens();
    if (tokens.access) headers['Authorization'] = `Bearer ${tokens.access}`;
    return headers;
  },

  async push(): Promise<{ ok: boolean; count: number }> {
    const pending = getChanges().filter(c => !c.synced);
    if (pending.length === 0) return { ok: true, count: 0 };
    if (this.isStaticExport()) {
      logger.warn('[SYNC] Push REST indisponible en mode SSG — utiliser fichier d\'export', { pending: pending.length });
      return { ok: false, count: 0 };
    }
    try {
      const adapter = getStorageAdapter();
      const payload = {
        deviceId: generateDeviceId(),
        changes: pending,
        snapshot: adapter.fullBackup(),
      };
      const response = await fetch('/api/sync/push', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      this.markSynced(pending.map(c => c.id));
      logger.info('[SYNC] Push réussi', { count: pending.length });
      return { ok: true, count: pending.length };
    } catch (e) {
      logger.warn('[SYNC] Push échoué', { error: String(e) });
      return { ok: false, count: 0 };
    }
  },

  async pull(): Promise<{ ok: boolean; changes: number; conflicts: number }> {
    if (this.isStaticExport()) {
      logger.warn('[SYNC] Pull REST indisponible en mode SSG — utiliser fichier d\'import');
      return { ok: false, changes: 0, conflicts: 0 };
    }
    try {
      const response = await fetch(`/api/sync/pull?deviceId=${generateDeviceId()}&since=${getState().lastSyncAt || 0}`, {
        headers: this.getAuthHeaders(),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const remote = await response.json();
      const adapter = getStorageAdapter();
      let conflictCount = 0;
      for (const change of remote.changes || []) {
        const local = adapter.getRecord(change.table, change.recordId);
        if (local && local.updated_at) {
          const localTime = new Date(local.updated_at).getTime();
          if (Math.abs(localTime - change.timestamp) < 1000) {
            const conflicts = getConflicts();
            conflicts.push({
              id: `conflict_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
              table: change.table,
              recordId: change.recordId,
              localVersion: local,
              remoteVersion: change.data,
              resolved: false,
            });
            saveConflicts(conflicts);
            conflictCount++;
            continue;
          }
        }
        if (change.operation === 'delete') {
          adapter.delete(change.table, change.recordId);
        } else {
          const existing = adapter.getRecord(change.table, change.recordId);
          if (existing) {
            adapter.update(change.table, change.recordId, { ...change.data, updated_at: new Date(change.timestamp).toISOString() });
          } else {
            adapter.insert(change.table, { ...change.data, id: change.recordId });
          }
        }
      }
      const state = getState();
      state.lastSyncAt = Date.now();
      saveState(state);
      logger.info('[SYNC] Pull réussi', { changes: remote.changes?.length || 0, conflicts: conflictCount });
      return { ok: true, changes: remote.changes?.length || 0, conflicts: conflictCount };
    } catch (e) {
      logger.warn('[SYNC] Pull échoué', { error: String(e) });
      return { ok: false, changes: 0, conflicts: 0 };
    }
  },

  async sync(): Promise<{ ok: boolean; pushed: number; pulled: number; conflicts: number }> {
    const push = await this.push();
    if (!push.ok) return { ok: false, pushed: 0, pulled: 0, conflicts: 0 };
    const pull = await this.pull();
    return { ok: pull.ok, pushed: push.count, pulled: pull.changes, conflicts: pull.conflicts };
  },

  resolveConflict(conflictId: string, resolution: 'local' | 'remote' | 'merge'): boolean {
    const conflicts = getConflicts();
    const conflict = conflicts.find(c => c.id === conflictId);
    if (!conflict || conflict.resolved) return false;
    const adapter = getStorageAdapter();
    if (resolution === 'local') {
      adapter.update(conflict.table, conflict.recordId, conflict.localVersion);
    } else if (resolution === 'remote') {
      adapter.update(conflict.table, conflict.recordId, conflict.remoteVersion);
    }
    conflict.resolved = true;
    conflict.resolution = resolution;
    conflict.resolvedAt = Date.now();
    saveConflicts(conflicts);
    logger.info('[SYNC] Conflit résolu', { conflictId, resolution });
    return true;
  },

  clearHistory(): void {
    localStorage.removeItem(CHANGE_LOG_KEY);
    localStorage.removeItem(CONFLICT_KEY);
    const state = getState();
    state.pendingChanges = 0;
    state.conflicts = [];
    saveState(state);
  },
};

// Auto-enregistrement des modifications via événements storage
if (typeof window !== 'undefined') {
  window.addEventListener('forsa-sync-change', ((e: CustomEvent) => {
    const { table, recordId, operation, data } = e.detail;
    if (!table || !recordId || !operation) return;
    try {
      syncEngine.recordChange(table, recordId, operation, data);
    } catch (err) {
      logger.warn('[SYNC] Échec enregistrement changement', { error: String(err) });
    }
  }) as EventListener);
}
