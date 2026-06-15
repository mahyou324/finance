// IndexedDBAdapter — Write-through cache pattern
// localStorage cache (sync reads) + IndexedDB (persistence + scalability)
import type { IStorageAdapter, DatabaseRecord, StorageStats } from './types';
import { logger } from '@/lib/logger';
import { autoBackup, notifyDataChange } from '@/lib/automation-runner';

const DB_NAME = 'forsa_finance_v2';
const DB_VERSION = 2;
const SCHEMA_VERSION_KEY = 'forsa_finance_schema_version';
const PREFIX = 'forsa_finance_';

const TABLES = [
  'companies', 'users', 'employees', 'products', 'invoices', 'invoice_items',
  'payslips', 'clients', 'suppliers', 'stock_movements', 'journal_entries',
  'chart_of_accounts', 'bank_accounts', 'bank_transactions', 'audit_logs',
  'sessions', 'settings', 'ged_documents', 'workflow_requests',
  'portal_access', 'api_tokens', 'api_webhooks', 'fraud_alerts',
];

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const table of TABLES) {
        if (!db.objectStoreNames.contains(table)) {
          const store = db.createObjectStore(table, { keyPath: 'id' });
          store.createIndex('created_at', 'created_at', { unique: false });
          store.createIndex('updated_at', 'updated_at', { unique: false });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class IndexedDBAdapter implements IStorageAdapter {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private db: IDBDatabase | null = null;
  private activeTransaction: { id: string; snapshots: Map<string, string>; committed: boolean } | null = null;
  private initialized = false;

  private async getDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    this.db = await openDB();
    return this.db;
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // === SYNC OPERATIONS (via localStorage cache) ===

  private cacheKey(table: string) { return `${PREFIX}${table}`; }

  private readCache<T>(table: string): T[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(this.cacheKey(table));
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  private writeCache(table: string, data: any[]): void {
    if (typeof window === 'undefined') return;
    try { localStorage.setItem(this.cacheKey(table), JSON.stringify(data)); } catch { /* cache non critique */ }
  }

  // === ASYNC INDEXEDDB OPERATIONS ===

  private async idbPut(table: string, record: any): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, 'readwrite');
      tx.objectStore(table).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private async idbDelete(table: string, id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, 'readwrite');
      tx.objectStore(table).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async idbGetAll(table: string): Promise<any[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, 'readonly');
      const req = tx.objectStore(table).getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  private async idbClear(table: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, 'readwrite');
      tx.objectStore(table).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // === PUBLIC SYNC INTERFACE ===

  getTable<T = DatabaseRecord>(tableName: string): T[] {
    return this.readCache<T>(tableName);
  }

  getRecord<T = DatabaseRecord>(name: string, id: string): T | null {
    const records = this.readCache<T>(name);
    return records.find((r: any) => r.id === id) || null;
  }

  insert<T extends DatabaseRecord>(tableName: string, record: T): T {
    const records = this.readCache(tableName);
    const newRecord: any = {
      ...(record as any),
      id: record.id || this.generateId(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    records.push(newRecord as any);
    this.writeCache(tableName, records);

    // Async IndexedDB write
    this.idbPut(tableName, newRecord).catch(e =>
      logger.warn('[IDB] Échec écriture asynchrone', { table: tableName, error: String(e) })
    );

    autoBackup(tableName);
    notifyDataChange('insert', tableName, [newRecord]);
    this.notifySyncChange(tableName, newRecord.id, 'insert', newRecord);
    return newRecord as T;
  }

  private notifySyncChange(tableName: string, recordId: string, operation: string, data: any): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('forsa-sync-change', {
      detail: { table: tableName, recordId, operation, data, timestamp: Date.now() }
    }));
  }

  insertBatch<T extends DatabaseRecord>(tableName: string, records: T[]): T[] {
    return this.withTransaction(() =>
      records.map(r => this.insert(tableName, r))
    );
  }

  update<T extends DatabaseRecord>(tableName: string, id: string, changes: Partial<T>): T | null {
    const records = this.readCache(tableName);
    const idx = records.findIndex((r: any) => r.id === id);
    if (idx === -1) return null;
    records[idx] = { ...(records[idx] as any), ...(changes as any), updated_at: new Date().toISOString() };
    this.writeCache(tableName, records);

    this.idbPut(tableName, records[idx]).catch(e =>
      logger.warn('[IDB] Échec update async', { table: tableName, error: String(e) })
    );

    autoBackup(tableName);
    notifyDataChange('update', tableName, [records[idx]]);
    this.notifySyncChange(tableName, id, 'update', records[idx]);
    return records[idx] as unknown as T;
  }

  delete(tableName: string, id: string): boolean {
    const records = this.readCache(tableName);
    const idx = records.findIndex((r: any) => r.id === id);
    if (idx === -1) return false;
    records.splice(idx, 1);
    this.writeCache(tableName, records);

    this.idbDelete(tableName, id).catch(e =>
      logger.warn('[IDB] Échec delete async', { table: tableName, error: String(e) })
    );

    this.notifySyncChange(tableName, id, 'delete', null);
    return true;
  }

  findAll<T = DatabaseRecord>(tableName: string, filters?: Record<string, any>): T[] {
    let records = this.readCache<T>(tableName);
    if (filters) {
      records = records.filter(r =>
        Object.entries(filters).every(([k, v]) => (r as any)[k] === v)
      );
    }
    return records;
  }

  // === TRANSACTIONS ===

  beginTransaction(): string {
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    this.activeTransaction = { id, snapshots: new Map(), committed: false };
    return id;
  }

  commitTransaction(): boolean {
    if (!this.activeTransaction || this.activeTransaction.committed) return false;
    this.activeTransaction.committed = true;
    this.activeTransaction.snapshots.clear();
    this.activeTransaction = null;
    return true;
  }

  rollbackTransaction(): boolean {
    if (!this.activeTransaction || this.activeTransaction.committed) return false;
    for (const [table, snapshot] of this.activeTransaction.snapshots.entries()) {
      try { localStorage.setItem(this.cacheKey(table), snapshot); } catch { /* rollback partiel non critique */ }
    }
    this.activeTransaction.committed = true;
    this.activeTransaction.snapshots.clear();
    this.activeTransaction = null;
    return true;
  }

  withTransaction<T>(callback: () => T): T {
    const isNested = this.activeTransaction !== null;
    if (!isNested) this.beginTransaction();
    try {
      const result = callback();
      if (!isNested) this.commitTransaction();
      return result;
    } catch (e) {
      if (!isNested) this.rollbackTransaction();
      throw e;
    }
  }

  // === MAINTENANCE ===

  async getSize(): Promise<number> {
    let total = 0;
    for (const table of TABLES) {
      const data = this.readCache(table);
      total += JSON.stringify(data).length;
    }
    return total;
  }

  async getStats(): Promise<StorageStats> {
    let used = 0, records = 0, tables = 0;
    for (const table of TABLES) {
      const data = this.readCache(table);
      if (data.length > 0) { tables++; records += data.length; used += JSON.stringify(data).length; }
    }
    return { used, total: 50 * 1024 * 1024, tables, records };
  }

  backup(): { timestamp: string; tables: string[]; size: number } {
    const tables: string[] = [];
    let totalSize = 0;
    for (const table of TABLES) {
      const data = this.readCache(table);
      if (data.length > 0) {
        tables.push(table);
        totalSize += JSON.stringify(data).length;
      }
    }
    const ts = new Date().toISOString();
    const backup = { timestamp: ts, version: '2.0.0', data: this.fullBackup() };
    localStorage.setItem(`${PREFIX}_backup_${ts.replace(/[:.]/g, '-')}`, JSON.stringify(backup));
    return { timestamp: ts, tables, size: totalSize };
  }

  fullBackup(): Record<string, any> {
    const data: Record<string, any> = {};
    for (const table of TABLES) data[table] = this.readCache(table);
    return data;
  }

  restore(data: Record<string, any>): void {
    for (const [table, records] of Object.entries(data)) {
      this.writeCache(table, records as any[]);
      // Sync to IndexedDB
      (async () => {
        try {
          await this.idbClear(table);
          for (const r of records as any[]) await this.idbPut(table, r);
        } catch { /* échec silencieux de la synchro IndexedDB */ }
      })();
    }
  }

  clearAllData(): void {
    for (const table of TABLES) {
      localStorage.removeItem(this.cacheKey(table));
    }
    indexedDB.deleteDatabase(DB_NAME);
  }

  integrityCheck(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    for (const table of TABLES) {
      try {
        const records = this.readCache(table);
        if (!Array.isArray(records)) { errors.push(`Table "${table}" corrompue`); continue; }
        for (let i = 0; i < records.length; i++) {
          const rec = records[i] as any;
          if (!rec || typeof rec !== 'object') errors.push(`Table "${table}" invalide index ${i}`);
          else if (!rec.id) errors.push(`Table "${table}" sans ID index ${i}`);
        }
      } catch (e) { errors.push(`Erreur "${table}": ${String(e)}`); }
    }
    return { valid: errors.length === 0, errors };
  }

  // === MIGRATION ===

  getSchemaVersion(): number {
    try { return parseInt(localStorage.getItem(SCHEMA_VERSION_KEY) || '0', 10); } catch { return 0; }
  }

  setSchemaVersion(v: number): void {
    localStorage.setItem(SCHEMA_VERSION_KEY, String(v));
  }

  async runMigrations(): Promise<void> {
    const v = this.getSchemaVersion();
    if (v < 2) {
      logger.info('[IDB] Migration v2: synchronisation IndexedDB...');
      await this.syncCacheToIndexedDB();
      this.setSchemaVersion(2);
    }
    this.initialized = true;
    logger.info('[IDB] Prêt');
  }

  private async syncCacheToIndexedDB(): Promise<void> {
    for (const table of TABLES) {
      const records = this.readCache(table);
      if (records.length === 0) continue;
      try {
        await this.idbClear(table);
        for (const r of records) await this.idbPut(table, r);
        logger.info(`[IDB] Sync: ${table} (${records.length})`);
      } catch (e) {
        logger.warn(`[IDB] Échec sync ${table}`, { error: String(e) });
      }
    }
  }

  /** Force sync all localStorage cache to IndexedDB */
  async forceSync(): Promise<void> {
    await this.syncCacheToIndexedDB();
    localStorage.setItem('forsa_finance_idb_synced', new Date().toISOString());
  }

  initializeDefaultData(): void {
    // Les données sont initialisées via les seeds
  }

  destroy(): void {
    this.db?.close();
    this.db = null;
  }
}

export const indexeddDBAdapter = new IndexedDBAdapter();
