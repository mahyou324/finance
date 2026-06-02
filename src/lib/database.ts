// Base de données locale blindée pour la production — Forsa Finance
// Architecture StorageAdapter (IndexedDB préféré, fallback localStorage)
// Transactions, vérification d'intégrité, rollback automatique, logs
import { logger } from './logger';
import { getStorageAdapter, getStorageType, initializeStorage } from './storage/factory';
import type { IStorageAdapter, DatabaseRecord } from './storage/types';

// Ré-export pour backward compat
export type { DatabaseRecord } from './storage/types';

class LocalDatabase {
  private adapter: IStorageAdapter;

  constructor() {
    this.adapter = getStorageAdapter();
  }

  private getAdapter(): IStorageAdapter {
    this.adapter = getStorageAdapter();
    return this.adapter;
  }

  getTable<T = DatabaseRecord>(tableName: string): T[] {
    return (this.getAdapter().getTable as any)(tableName) as T[];
  }

  setTable(tableName: string, records: DatabaseRecord[], event: string = 'update'): void {
    const adapter = this.getAdapter();
    if ('setTable' in adapter) {
      (adapter as any).setTable(tableName, records, event);
    } else {
      // Pour IndexedDB, on fait un delete+insert batch
      throw new Error('setTable not supported in current adapter — use insert/update/delete instead');
    }
  }

  beginTransaction(): string {
    return this.getAdapter().beginTransaction();
  }

  commitTransaction(): boolean {
    return this.getAdapter().commitTransaction();
  }

  rollbackTransaction(): boolean {
    return this.getAdapter().rollbackTransaction();
  }

  withTransaction<T>(callback: () => T): T {
    return this.getAdapter().withTransaction(callback);
  }

  insert(tableName: string, record: DatabaseRecord): DatabaseRecord {
    return (this.getAdapter().insert as any)(tableName, record);
  }

  insertBatch(tableName: string, records: DatabaseRecord[]): DatabaseRecord[] {
    return (this.getAdapter().insertBatch as any)(tableName, records);
  }

  findById(tableName: string, id: string): DatabaseRecord | null {
    return (this.getAdapter().getRecord as any)(tableName, id);
  }

  findAll(tableName: string, filters?: Record<string, any>): DatabaseRecord[] {
    return (this.getAdapter().findAll as any)(tableName, filters);
  }

  update(tableName: string, id: string, updates: Partial<DatabaseRecord>): DatabaseRecord | null {
    return (this.getAdapter().update as any)(tableName, id, updates);
  }

  delete(tableName: string, id: string): boolean {
    return (this.getAdapter().delete as any)(tableName, id);
  }

  integrityCheck(): { valid: boolean; errors: string[] } {
    return this.getAdapter().integrityCheck();
  }

  backup(): { timestamp: string; tables: string[]; size: number } {
    return this.getAdapter().backup();
  }

  clearAllData(): void {
    this.getAdapter().clearAllData();
  }

  initializeDefaultData(): void {
    this.getAdapter().initializeDefaultData();
  }

  initializeEmployees(): void {
    const existing = this.getTable('employees');
    if (existing.length > 0) return;
    const sample = [
      { id: 'emp-001', employee_number: 'EMP001', first_name: 'Ahmed', last_name: 'Benali', email: 'ahmed@entreprise.dz', position: 'Développeur', department: 'IT', salary: 80000, status: 'active' },
      { id: 'emp-002', employee_number: 'EMP002', first_name: 'Fatima', last_name: 'Khelifi', email: 'fatima@entreprise.dz', position: 'Comptable', department: 'Finance', salary: 65000, status: 'active' },
      { id: 'emp-003', employee_number: 'EMP003', first_name: 'Mohamed', last_name: 'Saidi', email: 'mohamed@entreprise.dz', position: 'Commercial', department: 'Ventes', salary: 55000, status: 'active' },
      { id: 'emp-004', employee_number: 'EMP004', first_name: 'Amina', last_name: 'Boudiaf', email: 'amina@entreprise.dz', position: 'Secrétaire', department: 'Administration', salary: 35000, status: 'active' },
      { id: 'emp-005', employee_number: 'EMP005', first_name: 'Karim', last_name: 'Meziane', email: 'karim@entreprise.dz', position: 'Technicien', department: 'Maintenance', salary: 45000, status: 'active' },
    ];
    sample.forEach(r => this.insert('employees', r));
  }

  getEmployees(): Promise<any[]> {
    return Promise.resolve(this.getTable('employees'));
  }

  addEmployee(employee: any): Promise<any> {
    return Promise.resolve(this.insert('employees', {
      ...employee,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
  }

  updateEmployee(employee: any): Promise<any> {
    return Promise.resolve(this.update('employees', employee.id, {
      ...employee,
      updated_at: new Date().toISOString(),
    }));
  }

  deleteEmployee(employeeId: string): Promise<void> {
    this.delete('employees', employeeId);
    return Promise.resolve();
  }

  getEmployee(employeeId: string): Promise<any | null> {
    return Promise.resolve(this.findById('employees', employeeId));
  }

  getStorageType(): string {
    return getStorageType();
  }
}

export const localDatabase = new LocalDatabase();

// Synchronisation multi-onglets
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key && e.key.startsWith('forsa_finance_')) {
      window.dispatchEvent(new CustomEvent('forsa-db-changed', {
        detail: { key: e.key, table: e.key.replace('forsa_finance_', '') }
      }));
    }
  });
}

export async function initDatabase(): Promise<LocalDatabase> {
  await initializeStorage();
  localDatabase.initializeDefaultData();
  return localDatabase;
}

export async function getDatabase(): Promise<LocalDatabase> {
  return localDatabase;
}

export function closeDatabase(): void {
  getStorageAdapter().destroy();
}

// Alerte capacité localStorage (< 20% restant)
export function checkStorageCapacity(): { ok: boolean; usedPercent: number; remaining: number; total: number } {
  if (typeof window === 'undefined') return { ok: true, usedPercent: 0, remaining: 0, total: 0 };
  try {
    let totalUsed = 0;
    const limit = 5 * 1024 * 1024; // 5 MB
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) totalUsed += localStorage.getItem(k)?.length || 0;
    }
    const percent = (totalUsed / limit) * 100;
    const remaining = limit - totalUsed;
    return { ok: percent < 80, usedPercent: Math.round(percent), remaining, total: limit };
  } catch { return { ok: true, usedPercent: 0, remaining: 0, total: 0 }; }
}

// Auto-init silencieux avec migration IndexedDB
if (typeof window !== 'undefined') {
  initializeStorage().then(async () => {
    try {
      if (getStorageType() === 'indexedDB') {
        const { migrateToIndexedDB } = await import('./storage/factory');
        await migrateToIndexedDB();
        logger.info('[DB] Migration IndexedDB effectuée');
      }
      localDatabase.initializeDefaultData();
      const { installAuditHooks } = await import('./audit-trail');
      await installAuditHooks();

      const cap = checkStorageCapacity();
      if (!cap.ok) {
        logger.warn('[DB] Capacité faible', { usedPercent: cap.usedPercent });
        window.dispatchEvent(new CustomEvent('forsa-storage-warning', {
          detail: { usedPercent: cap.usedPercent, remaining: cap.remaining }
        }));
      }
    } catch (e) {
      logger.error('[DB] Échec initialisation auto', { error: String(e) });
    }
  });
}

// Récupération depuis IndexedDB si localStorage vidé
export async function recoverFromIndexedDB(): Promise<boolean> {
  if (getStorageType() !== 'indexedDB') return false;
  try {
    const { indexeddDBAdapter } = await import('./storage/indexed-db-adapter');
    const tables = ['companies','employees','products','invoices','invoice_items','payslips','clients','suppliers','stock_movements','journal_entries','chart_of_accounts','bank_accounts','bank_transactions','audit_logs','sessions','settings','ged_documents','workflow_requests','portal_access','api_tokens','api_webhooks','fraud_alerts','users'];
    let recovered = 0;
    for (const table of tables) {
      const records = await indexeddDBAdapter.idbGetAll(table);
      if (records.length > 0) {
        localStorage.setItem(`forsa_finance_${table}`, JSON.stringify(records));
        recovered += records.length;
      }
    }
    logger.info(`[DB] Récupération IndexedDB: ${recovered} enregistrements`);
    window.dispatchEvent(new CustomEvent('forsa-db-changed', { detail: { event: 'recovery', table: '*' } }));
    return recovered > 0;
  } catch (e) {
    logger.error('[DB] Échec récupération IndexedDB', { error: String(e) });
    return false;
  }
}
