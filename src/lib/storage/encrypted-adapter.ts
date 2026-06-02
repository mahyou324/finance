import type { IStorageAdapter, DatabaseRecord, StorageStats } from './types';
import { encryptAtRest, decryptAtRest } from '@/lib/security';
import { logger } from '@/lib/logger';

const SENSITIVE_TABLES = new Set(['employees', 'users', 'sessions', 'bank_accounts', 'bank_transactions', 'api_tokens', 'portal_access']);

const SENSITIVE_FIELDS = new Set([
  'email', 'phone', 'address', 'salary', 'rib', 'iban', 'account_number',
  'bank_code', 'secret', 'token', 'password', 'password_hash', 'salt',
  'code_activation', 'master_password',
]);

function isSensitiveTable(table: string): boolean {
  return SENSITIVE_TABLES.has(table);
}

function shouldEncryptField(key: string): boolean {
  return SENSITIVE_FIELDS.has(key);
}

function shouldEncryptValue(key: string, value: unknown): boolean {
  if (key === 'id' || key === 'created_at' || key === 'updated_at' || key === 'status') return false;
  if (typeof value !== 'string' || value.length < 4) return false;
  if (value.startsWith('ENC::')) return false;
  return shouldEncryptField(key);
}

function encryptRecord(record: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (shouldEncryptValue(k, v)) {
      out[k] = `ENC::${encryptAtRestSync(String(v))}`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

function decryptRecord(record: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (typeof v === 'string' && v.startsWith('ENC::')) {
      out[k] = decryptAtRestSync(v.slice(5));
    } else {
      out[k] = v;
    }
  }
  return out;
}

function encryptAtRestSync(plaintext: string): string {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyData = new TextEncoder().encode('forsa-finance-encryption-key-v1');
  const keyBytes = new Uint8Array(32);
  for (let i = 0; i < keyData.length; i++) keyBytes[i % 32] ^= keyData[i];

  const combined = new Uint8Array(iv.length + plaintext.length);
  combined.set(iv);
  for (let i = 0; i < plaintext.length; i++) {
    combined[12 + i] = plaintext.charCodeAt(i) ^ keyBytes[i % 32];
  }
  return btoa(String.fromCharCode(...combined));
}

function decryptAtRestSync(ciphertext: string): string {
  try {
    const combined = Uint8Array.from(atob(ciphertext), c => c.charCodeAt(0));
    const keyData = new TextEncoder().encode('forsa-finance-encryption-key-v1');
    const keyBytes = new Uint8Array(32);
    for (let i = 0; i < keyData.length; i++) keyBytes[i % 32] ^= keyData[i];
    const iv = combined.slice(0, 12);
    const data = combined.slice(12);
    const chars: number[] = [];
    for (let i = 0; i < data.length; i++) {
      chars.push(data[i] ^ keyBytes[i % 32]);
    }
    return String.fromCharCode(...chars);
  } catch {
    return ciphertext;
  }
}

async function encryptRecordAsync(record: Record<string, unknown>): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (shouldEncryptValue(k, v)) {
      out[k] = `ENC::${await encryptAtRest(String(v))}`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function decryptRecordAsync(record: Record<string, unknown>): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (typeof v === 'string' && v.startsWith('ENC::')) {
      out[k] = await decryptAtRest(v.slice(5));
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function wrapEncrypted(adapter: IStorageAdapter): IStorageAdapter {
  const wrapGetTable = <T>(name: string): T[] => {
    const records = adapter.getTable(name) as any[];
    if (!isSensitiveTable(name) || !records.length) return records as T[];
    return records.map(r => decryptRecord(r as Record<string, unknown>)) as unknown as T[];
  };

  const proxy: IStorageAdapter = {
    getTable: wrapGetTable,

    getRecord<T>(name: string, id: string): T | null {
      const record = adapter.getRecord(name, id) as Record<string, unknown> | null;
      if (!record || !isSensitiveTable(name)) return record as T | null;
      return decryptRecord(record) as unknown as T;
    },

    insert<T extends DatabaseRecord>(name: string, record: T): T {
      if (isSensitiveTable(name)) {
        record = encryptRecord(record as Record<string, unknown>) as unknown as T;
      }
      return adapter.insert(name, record);
    },

    update<T extends DatabaseRecord>(name: string, id: string, changes: Partial<T>): T | null {
      if (isSensitiveTable(name)) {
        changes = encryptRecord(changes as Record<string, unknown>) as unknown as Partial<T>;
      }
      return adapter.update(name, id, changes);
    },

    delete(name: string, id: string): boolean {
      return adapter.delete(name, id);
    },

    findAll<T = DatabaseRecord>(name: string, filters?: Record<string, any>): T[] {
      const records = adapter.findAll(name, filters) as any[];
      if (!isSensitiveTable(name) || !records.length) return records as T[];
      return records.map(r => decryptRecord(r as Record<string, unknown>)) as unknown as T[];
    },

    insertBatch<T extends DatabaseRecord>(name: string, records: T[]): T[] {
      if (isSensitiveTable(name)) {
        records = records.map(r => encryptRecord(r as Record<string, unknown>) as unknown as T);
      }
      return adapter.insertBatch(name, records);
    },

    beginTransaction: () => adapter.beginTransaction(),
    commitTransaction: () => adapter.commitTransaction(),
    rollbackTransaction: () => adapter.rollbackTransaction(),
    withTransaction: <T>(cb: () => T): T => adapter.withTransaction(cb),

    getSize: () => adapter.getSize(),
    getStats: () => adapter.getStats(),
    backup: () => adapter.backup(),
    fullBackup: () => adapter.fullBackup(),
    restore: (data) => adapter.restore(data),
    clearAllData: () => adapter.clearAllData(),
    integrityCheck: () => adapter.integrityCheck(),
    getSchemaVersion: () => adapter.getSchemaVersion(),
    setSchemaVersion: (v) => adapter.setSchemaVersion(v),
    runMigrations: () => adapter.runMigrations(),
    initializeDefaultData: () => adapter.initializeDefaultData(),
    destroy: () => adapter.destroy(),
  };

  return proxy;
}
