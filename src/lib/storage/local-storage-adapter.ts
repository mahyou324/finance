// LocalStorageAdapter — Fallback legacy (même comportement que l'actuel database.ts)
import type { IStorageAdapter, DatabaseRecord, StorageStats } from './types';
import { logger } from '@/lib/logger';
import { autoBackup, notifyDataChange } from '@/lib/automation-runner';
import { logAudit } from '@/lib/audit-trail';
import { readChunkedTable, writeChunkedTable, getChunkCount, clearChunkedTable, getAllChunkedKeys } from './chunking';

const DB_PREFIX = 'forsa_finance_';
const SCHEMA_VERSION_KEY = `${DB_PREFIX}_schema_version`;

export class LocalStorageAdapter implements IStorageAdapter {
  private prefix = DB_PREFIX;
  private activeTransaction: { id: string; snapshots: Map<string, string>; committed: boolean } | null = null;
  private integrityChecked = false;

  private getStorageKey(tableName: string): string {
    return `${this.prefix}${tableName}`;
  }

  private safeJsonParse<T>(raw: string | null, fallback: T): T {
    try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
  }

  private readTableRaw(tableName: string): string | null {
    if (typeof window === 'undefined') return null;
    try { return localStorage.getItem(this.getStorageKey(tableName)); } catch { return null; }
  }

  private writeTableRaw(tableName: string, raw: string): boolean {
    if (typeof window === 'undefined') return false;
    try { localStorage.setItem(this.getStorageKey(tableName), raw); return true; }
    catch (e) { logger.error('[DB] Écriture impossible', { table: tableName, error: String(e) }); return false; }
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  getTable<T = DatabaseRecord>(tableName: string): T[] {
    if (typeof window === 'undefined') return [];
    try {
      if (getChunkCount(tableName) > 0) return readChunkedTable<T>(tableName);
      return this.safeJsonParse(this.readTableRaw(tableName), []);
    }
    catch (e) { logger.error('[DB] Erreur lecture', { table: tableName, error: String(e) }); return []; }
  }

  getRecord<T = DatabaseRecord>(name: string, id: string): T | null {
    const records = this.getTable<T>(name);
    return records.find((r: any) => r.id === id) || null;
  }

  insert<T extends DatabaseRecord>(tableName: string, record: T): T {
    const records = this.getTable(tableName);
    const newRecord = { ...record, id: record.id || this.generateId(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as unknown as T;
    records.push(newRecord);
    this.setTable(tableName, records, 'insert');
    this.notifySyncChange(tableName, newRecord.id, 'insert', newRecord);
    logger.info('[DB] insertion', { table: tableName, id: newRecord.id });
    return newRecord;
  }

  insertBatch<T extends DatabaseRecord>(tableName: string, records: T[]): T[] {
    return this.withTransaction(() => records.map(r => this.insert(tableName, r)));
  }

  update<T extends DatabaseRecord>(tableName: string, id: string, changes: Partial<T>): T | null {
    const records = this.getTable(tableName);
    const index = records.findIndex((r: any) => r.id === id);
    if (index === -1) return null;
    records[index] = { ...records[index], ...changes, updated_at: new Date().toISOString() };
    this.setTable(tableName, records);
    this.notifySyncChange(tableName, id, 'update', records[index]);
    logger.info('[DB] update', { table: tableName, id });
    return records[index] as unknown as T;
  }

  delete(tableName: string, id: string): boolean {
    const records = this.getTable(tableName);
    const index = records.findIndex((r: any) => r.id === id);
    if (index === -1) { logger.warn('[DB] Suppression impossible', { table: tableName, id }); return false; }
    records.splice(index, 1);
    this.setTable(tableName, records);
    this.notifySyncChange(tableName, id, 'delete', null);
    logger.info('[DB] delete', { table: tableName, id });
    return true;
  }

  private notifySyncChange(tableName: string, recordId: string, operation: string, data: any): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('forsa-sync-change', {
      detail: { table: tableName, recordId, operation, data, timestamp: Date.now() }
    }));
  }

  findAll<T = DatabaseRecord>(tableName: string, filters?: Record<string, any>): T[] {
    let records = this.getTable<T>(tableName);
    if (filters) {
      records = records.filter(r => Object.entries(filters).every(([k, v]) => (r as any)[k] === v));
    }
    return records;
  }

  setTable(tableName: string, records: DatabaseRecord[], event: string = 'update'): void {
    if (typeof window === 'undefined') return;
    try {
      autoBackup(tableName);
      if (this.activeTransaction && !this.activeTransaction.committed) {
        if (!this.activeTransaction.snapshots.has(tableName)) {
          this.activeTransaction.snapshots.set(tableName, this.readTableRaw(tableName) ?? '[]');
        }
      }
      if (records.length > 500) {
        writeChunkedTable(tableName, records);
      } else {
        this.writeTableRaw(tableName, JSON.stringify(records));
      }
      notifyDataChange(event, tableName, records);
    } catch (e) {
      logger.error('[DB] Erreur sauvegarde', { table: tableName, error: String(e) });
      throw new Error(`Impossible d'enregistrer ${tableName}. Vérifiez l'espace de stockage.`);
    }
  }

  beginTransaction(): string {
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    this.activeTransaction = { id, snapshots: new Map(), committed: false };
    logger.info('[DB] Transaction débutée', { id });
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
    try {
      for (const [tableName, snapshot] of this.activeTransaction.snapshots.entries()) {
        this.writeTableRaw(tableName, snapshot);
      }
    } catch (e) { logger.error('[DB] Erreur rollback', { error: String(e) }); return false; }
    finally { this.activeTransaction.committed = true; this.activeTransaction.snapshots.clear(); this.activeTransaction = null; }
    return true;
  }

  withTransaction<T>(callback: () => T): T {
    const isNested = this.activeTransaction !== null;
    if (!isNested) this.beginTransaction();
    try {
      const result = callback();
      if (!isNested) this.commitTransaction();
      return result;
    } catch (e) { if (!isNested) this.rollbackTransaction(); throw e; }
  }

  async getSize(): Promise<number> {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(this.prefix) || key?.includes('_chunk_') || key?.includes('_chunks')) total += (localStorage.getItem(key)?.length || 0);
    }
    return total;
  }

  async getStats(): Promise<StorageStats> {
    let used = 0;
    let tables = 0;
    let records = 0;
    const seen = new Set<string>();
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (key?.startsWith(this.prefix) || key?.includes('_chunk_') || key?.includes('_chunks')) {
        const baseName = key.replace(this.prefix, '').replace(/_chunk_\d+$/, '').replace(/_chunks$/, '');
        if (!seen.has(baseName)) { seen.add(baseName); tables++; }
        const raw = localStorage.getItem(key) || '';
        used += raw.length;
        try { records += JSON.parse(raw).length; } catch { /* données corrompues ignorées */ }
      }
    }
    return { used, total: 5 * 1024 * 1024, tables, records };
  }

  backup(): { timestamp: string; tables: string[]; size: number } {
    const tables: string[] = [];
    let totalSize = 0;
    const data: Record<string, string> = {};
    const allKeys: string[] = [];
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith(this.prefix) || k.includes('_chunk_') || k.includes('_chunks'))) allKeys.push(k);
      }
    }
    for (const key of allKeys) {
      const raw = localStorage.getItem(key);
      if (raw) {
        const tableName = key.replace(this.prefix, '');
        tables.push(tableName);
        totalSize += raw.length;
        data[tableName] = raw;
      }
    }
    const backup = { timestamp: new Date().toISOString(), version: '2.0.0', data };
    localStorage.setItem(`${this.prefix}_backup_${new Date().toISOString().replace(/[:.]/g, '-')}`, JSON.stringify(backup));
    return { timestamp: backup.timestamp, tables, size: totalSize };
  }

  fullBackup(): Record<string, any> {
    const data: Record<string, any> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(this.prefix) || key?.includes('_chunk_') || key?.includes('_chunks')) {
        try { data[key.replace(this.prefix, '')] = JSON.parse(localStorage.getItem(key) || '[]'); } catch { /* données corrompues ignorées */ }
      }
    }
    return data;
  }

  restore(data: Record<string, any>): void {
    for (const [table, records] of Object.entries(data)) {
      if (Array.isArray(records) && records.length > 500) {
        writeChunkedTable(table, records as any[]);
      } else {
        localStorage.setItem(this.getStorageKey(table), JSON.stringify(records));
      }
    }
    logger.info('[DB] Restauration terminée', { tables: Object.keys(data).length });
  }

  clearAllData(): void {
    if (typeof window === 'undefined') return;
    Object.keys(localStorage).filter(k => k.startsWith(this.prefix) || k.includes('_chunk_') || k.includes('_chunks')).forEach(k => localStorage.removeItem(k));
  }

  integrityCheck(): { valid: boolean; errors: string[] } {
    this.integrityChecked = true;
    const errors: string[] = [];
    const tables = ['companies', 'users', 'employees', 'products', 'invoices', 'payslips', 'clients', 'suppliers', 'stock_movements', 'journal_entries', 'chart_of_accounts', 'bank_accounts'];
    for (const table of tables) {
      try {
        const raw = this.readTableRaw(table);
        if (raw === null) continue;
        const parsed = this.safeJsonParse(raw, null);
        if (!Array.isArray(parsed)) { errors.push(`Table "${table}" corrompue: pas un tableau`); continue; }
        for (let i = 0; i < (parsed as any[]).length; i++) {
          const rec = (parsed as any[])[i];
          if (!rec || typeof rec !== 'object') errors.push(`Table "${table}" enregistrement invalide index ${i}`);
          else if (!rec.id) errors.push(`Table "${table}" enregistrement sans ID index ${i}`);
        }
      } catch (e) { errors.push(`Erreur vérification table "${table}": ${String(e)}`); }
    }
    if (errors.length > 0) logger.error('[DB] Intégrité échec', { errors });
    else logger.info('[DB] Intégrité OK');
    return { valid: errors.length === 0, errors };
  }

  getSchemaVersion(): number { return this.safeJsonParse(localStorage.getItem(SCHEMA_VERSION_KEY), 0); }
  setSchemaVersion(v: number): void { localStorage.setItem(SCHEMA_VERSION_KEY, String(v)); }

  async runMigrations(): Promise<void> {
    const v = this.getSchemaVersion();
    if (v < 1) {
      logger.info('[DB] Migration v1: schema initial');
      this.setSchemaVersion(1);
    }
    logger.info('[DB] Migrations terminées', { version: this.getSchemaVersion() });
  }

  initializeDefaultData(): void {
    if (!this.integrityChecked) { const check = this.integrityCheck(); if (!check.valid) logger.warn('[DB] Initialisation avec incohérences'); }
    this.seedIfEmpty('companies', [
      { id: 'default-company', name: 'Entreprise Demo', address: 'Alger, Algérie', phone: '+213 21 XX XX XX', email: 'contact@entreprise.dz', nif: '123456789012345', rc: '16/00-1234567', industry: 'Services', employee_count: 10 },
    ]);
    this.seedIfEmpty('calendar_events', [
      { id: 'evt-001', title: 'Réunion équipe', description: 'Réunion hebdomadaire', start_date: new Date().toISOString(), end_date: new Date(Date.now() + 3600000).toISOString(), all_day: false, type: 'reunion', participants: ['emp-001', 'emp-002'], creator_id: 'emp-001', color: '#3b82f6', created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
      { id: 'evt-002', title: 'Rappel paie', description: 'Date limite paie', start_date: new Date(Date.now() + 86400000 * 2).toISOString(), end_date: new Date(Date.now() + 86400000 * 2).toISOString(), all_day: true, type: 'rappel', participants: ['emp-002'], creator_id: 'emp-002', color: '#f43f5e', created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
    ]);
    this.seedIfEmpty('message_channels', [
      { id: 'chan-001', name: 'Général', type: 'groupe', members: ['emp-001', 'emp-002', 'emp-003', 'emp-004', 'emp-005'], last_message: 'Bienvenue sur Forsa !', last_message_at: new Date().toISOString(), created_at: new Date().toISOString() },
      { id: 'chan-002', name: 'IT', type: 'groupe', members: ['emp-001', 'emp-003'], last_message: 'Nouveau déploiement', last_message_at: new Date().toISOString(), created_at: new Date().toISOString() },
    ]);
    this.seedIfEmpty('messages', [
      { id: 'msg-001', channel_id: 'chan-001', sender_id: 'emp-001', sender_name: 'Ahmed Benali', content: 'Bonjour à tous ! Bienvenue sur Forsa Messagerie.', read_by: ['emp-001', 'emp-002'], created_at: new Date().toISOString() },
      { id: 'msg-002', channel_id: 'chan-001', sender_id: 'emp-002', sender_name: 'Fatima Khelifi', content: 'Merci Ahmed ! Super outil.', read_by: ['emp-001', 'emp-002'], created_at: new Date(Date.now() + 60000).toISOString() },
    ]);
    this.seedIfEmpty('employees', [
      { id: 'emp-001', employee_number: 'EMP001', first_name: 'Ahmed', last_name: 'Benali', email: 'ahmed@entreprise.dz', position: 'Développeur', department: 'IT', salary: 80000, status: 'active', company_id: 'default-company' },
      { id: 'emp-002', employee_number: 'EMP002', first_name: 'Fatima', last_name: 'Khelifi', email: 'fatima@entreprise.dz', position: 'Comptable', department: 'Finance', salary: 65000, status: 'active', company_id: 'default-company' },
      { id: 'emp-003', employee_number: 'EMP003', first_name: 'Mohamed', last_name: 'Saidi', email: 'mohamed@entreprise.dz', position: 'Commercial', department: 'Ventes', salary: 55000, status: 'active', company_id: 'default-company' },
      { id: 'emp-004', employee_number: 'EMP004', first_name: 'Amina', last_name: 'Boudiaf', email: 'amina@entreprise.dz', position: 'Secrétaire', department: 'Administration', salary: 35000, status: 'active', company_id: 'default-company' },
      { id: 'emp-005', employee_number: 'EMP005', first_name: 'Karim', last_name: 'Meziane', email: 'karim@entreprise.dz', position: 'Technicien', department: 'Maintenance', salary: 45000, status: 'active', company_id: 'default-company' },
    ]);
    this.backup();
  }

  private seedIfEmpty(table: string, data: DatabaseRecord[]): void {
    if (this.getTable(table).length === 0) {
      data.forEach(r => this.insert(table, r));
    }
  }

  destroy(): void { /* localStorage persiste */ }
}

export const localStorageAdapter = new LocalStorageAdapter();
