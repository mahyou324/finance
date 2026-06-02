import { describe, it, expect, beforeEach } from 'vitest';
import { localDatabase } from '@/lib/database';

// Wipe ALL localStorage before each test (including auto-backup keys, automation keys, etc.)
beforeEach(() => {
  localStorage.clear();
});

describe('Database CRUD', () => {
  it('getTable retourne tableau vide pour table inexistante', () => {
    expect(localDatabase.getTable('test_table')).toEqual([]);
  });

  it('insert ajoute un enregistrement avec id et dates', () => {
    const record = localDatabase.insert('test_table', { id: 'test-1', name: 'Test' as any });
    expect(record.id).toBeTruthy();
    expect(record.created_at).toBeTruthy();
    expect(record.updated_at).toBeTruthy();
    expect(record.name).toBe('Test');
  });

  it('insert préserve un id existant', () => {
    const record = localDatabase.insert('test_table', { id: 'custom-id', name: 'Test' as any });
    expect(record.id).toBe('custom-id');
  });

  it('getTable retourne tous les enregistrements', () => {
    localDatabase.insert('test_table', { id: 'a', name: 'A' as any });
    localDatabase.insert('test_table', { id: 'b', name: 'B' as any });
    const records = localDatabase.getTable('test_table');
    expect(records).toHaveLength(2);
  });

  it('findById retourne un enregistrement par id', () => {
    const inserted = localDatabase.insert('test_table', { id: 'find-me', name: 'Test' as any });
    const found = localDatabase.findById('test_table', inserted.id!);
    expect(found).toBeTruthy();
    expect(found!.name).toBe('Test');
  });

  it('findById retourne null pour id inconnu', () => {
    expect(localDatabase.findById('test_table', 'inexistant')).toBeNull();
  });

  it('findAll retourne tous les enregistrements sans filtre', () => {
    localDatabase.insert('test_table', { id: 'fa1', name: 'A' as any });
    expect(localDatabase.findAll('test_table')).toHaveLength(1);
  });

  it('findAll filtre par clé-valeur', () => {
    localDatabase.insert('test_table', { id: 'fb1', name: 'A' as any, category: 'X' });
    localDatabase.insert('test_table', { id: 'fb2', name: 'B' as any, category: 'Y' });
    const filtered = localDatabase.findAll('test_table', { category: 'X' });
    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('A');
  });

  it('update modifie un enregistrement', () => {
    const inserted = localDatabase.insert('test_table', { id: 'upd1', name: 'Avant' as any });
    const updated = localDatabase.update('test_table', inserted.id!, { name: 'Après' });
    expect(updated).toBeTruthy();
    expect(updated!.name).toBe('Après');
  });

  it('update retourne null pour id inconnu', () => {
    expect(localDatabase.update('test_table', 'inexistant', { name: 'X' })).toBeNull();
  });

  it('delete supprime un enregistrement', () => {
    const inserted = localDatabase.insert('test_table', { id: 'del1', name: 'À supprimer' as any });
    const deleted = localDatabase.delete('test_table', inserted.id!);
    expect(deleted).toBe(true);
    expect(localDatabase.findById('test_table', inserted.id!)).toBeNull();
  });

  it('delete retourne false pour id inconnu', () => {
    expect(localDatabase.delete('test_table', 'inexistant')).toBe(false);
  });
});

describe('Database — Transactions', () => {
  it('beginTransaction et commitTransaction', () => {
    const txId = localDatabase.beginTransaction();
    expect(txId).toBeTruthy();
    expect(localDatabase.commitTransaction()).toBe(true);
  });

  it('transaction: rollback annule les changements', () => {
    localDatabase.beginTransaction();
    localDatabase.insert('test_table', { id: 'rb1', name: 'À annuler' as any });
    localDatabase.rollbackTransaction();
    expect(localDatabase.getTable('test_table')).toHaveLength(0);
  });

  it('transaction: commit persiste les changements', () => {
    localDatabase.beginTransaction();
    localDatabase.insert('test_table', { id: 'cm1', name: 'Persistant' as any });
    localDatabase.commitTransaction();
    expect(localDatabase.getTable('test_table')).toHaveLength(1);
  });

  it('withTransaction: callback réussi → commit', () => {
    const result = localDatabase.withTransaction(() => {
      localDatabase.insert('test_table', { id: 'wt1', name: 'Dans transaction' as any });
      return 'success';
    });
    expect(result).toBe('success');
    expect(localDatabase.getTable('test_table')).toHaveLength(1);
  });

  it('withTransaction: callback erreur → rollback', () => {
    expect(() => {
      localDatabase.withTransaction(() => {
        localDatabase.insert('test_table', { id: 'we1', name: 'À annuler' as any });
        throw new Error('Test rollback');
      });
    }).toThrow('Test rollback');
    expect(localDatabase.getTable('test_table')).toHaveLength(0);
  });
});

describe('Database — Backup/Restore', () => {
  it('backup retourne timestamp et tables', () => {
    localDatabase.insert('test_table', { id: 'bk1', name: 'Test' as any });
    const result = localDatabase.backup();
    expect(result.timestamp).toBeTruthy();
    expect(result.tables).toContain('test_table');
  });

  it('usines integrityCheck: table vide est valide', () => {
    const result = localDatabase.integrityCheck();
    expect(result.valid).toBe(true);
  });

  it('integrityCheck: table avec données valides', () => {
    localDatabase.insert('test_table', { id: 'valid-id', name: 'Test' as any });
    const result = localDatabase.integrityCheck();
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});

describe('Database — StorageAdapter', () => {
  it('insertBatch ajoute plusieurs enregistrements', () => {
    const records = localDatabase.insertBatch('test_table', [
      { id: 'b1', name: 'A' as any },
      { id: 'b2', name: 'B' as any },
      { id: 'b3', name: 'C' as any },
    ]);
    expect(records).toHaveLength(3);
    expect(localDatabase.getTable('test_table')).toHaveLength(3);
  });
});
