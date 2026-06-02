// StorageAdapter — Interface unifiée pour toutes les sources de données
export interface DatabaseRecord {
  id: string;
  [key: string]: any;
}

export interface StorageStats {
  used: number;
  total: number;
  tables: number;
  records: number;
}

export interface IStorageAdapter {
  // CRUD
  getTable<T = DatabaseRecord>(name: string): T[];
  getRecord<T = DatabaseRecord>(name: string, id: string): T | null;
  insert<T extends DatabaseRecord>(name: string, record: T): T;
  update<T extends DatabaseRecord>(name: string, id: string, changes: Partial<T>): T | null;
  delete(name: string, id: string): boolean;
  findAll<T = DatabaseRecord>(name: string, filters?: Record<string, any>): T[];
  insertBatch<T extends DatabaseRecord>(name: string, records: T[]): T[];

  // Transaction
  beginTransaction(): string;
  commitTransaction(): boolean;
  rollbackTransaction(): boolean;
  withTransaction<T>(callback: () => T): T;

  // Maintenance
  getSize(): Promise<number>;
  getStats(): Promise<StorageStats>;
  backup(): { timestamp: string; tables: string[]; size: number };
  fullBackup(): Record<string, any>;
  restore(data: Record<string, any>): void;
  clearAllData(): void;
  integrityCheck(): { valid: boolean; errors: string[] };

  // Schema / migration
  getSchemaVersion(): number;
  setSchemaVersion(v: number): void;
  runMigrations(): Promise<void>;

  // Lifecycle
  initializeDefaultData(): void;
  destroy(): void;
}
