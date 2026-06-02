import { getStorageAdapter } from './storage/factory';
import type { DatabaseRecord } from './storage/types';

export interface SoftDeletable {
  is_deleted?: boolean;
  deleted_at?: string | null;
}

export type WithSoftDelete<T> = T & SoftDeletable;

export interface QueryOptions {
  filters?: Record<string, any>;
  includeDeleted?: boolean;
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
}

export class Repository<T extends DatabaseRecord> {
  constructor(protected tableName: string) {}

  protected get adapter() {
    return getStorageAdapter();
  }

  findAll(options: QueryOptions = {}): T[] {
    let records = this.adapter.findAll<T>(this.tableName, options.filters);

    if (!options.includeDeleted) {
      records = records.filter(r => !(r as any).is_deleted);
    }

    if (options.orderBy) {
      records.sort((a: any, b: any) => {
        const av = a[options.orderBy!];
        const bv = b[options.orderBy!];
        if (av == null) return 1;
        if (bv == null) return -1;
        const cmp = av < bv ? -1 : av > bv ? 1 : 0;
        return options.orderDir === 'desc' ? -cmp : cmp;
      });
    }

    if (options.offset) records = records.slice(options.offset);
    if (options.limit) records = records.slice(0, options.limit);

    return records;
  }

  findById(id: string): T | null {
    const record = this.adapter.getRecord<T>(this.tableName, id);
    if (!record || (record as any).is_deleted) return null;
    return record;
  }

  findOne(filters: Record<string, any>): T | null {
    const results = this.findAll({ filters, limit: 1 });
    return results[0] || null;
  }

  create(data: Partial<T>): T {
    const now = new Date().toISOString();
    return this.adapter.insert<T>(this.tableName, {
      ...data,
      created_at: now,
      updated_at: now,
    } as unknown as T);
  }

  update(id: string, changes: Partial<T>): T | null {
    const record = this.findById(id);
    if (!record) return null;
    return this.adapter.update(this.tableName, id, {
      ...changes,
      updated_at: new Date().toISOString(),
    } as any);
  }

  delete(id: string): boolean {
    return this.adapter.delete(this.tableName, id);
  }

  softDelete(id: string): T | null {
    return this.update(id, { is_deleted: true, deleted_at: new Date().toISOString() } as any);
  }

  restore(id: string): T | null {
    return this.update(id, { is_deleted: false, deleted_at: null } as any);
  }

  count(options: QueryOptions = {}): number {
    return this.findAll(options).length;
  }

  exists(filters: Record<string, any>): boolean {
    return this.findOne(filters) !== null;
  }

  getDeleted(): T[] {
    return this.adapter.findAll<T>(this.tableName).filter(r => (r as any).is_deleted);
  }

  permanentlyDelete(id: string): boolean {
    return this.adapter.delete(this.tableName, id);
  }
}
