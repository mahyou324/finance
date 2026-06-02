// Tests Backup/Restore — Export, import, chiffré, legacy
import { describe, it, expect, beforeEach } from 'vitest';
import { exportBackup, importBackup } from '@/lib/backup';

describe('Backup — Export', () => {
  beforeEach(() => {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('forsa_finance_'));
    keys.forEach(k => localStorage.removeItem(k));
    // Add test data
    localStorage.setItem('forsa_finance_test_table', JSON.stringify([{ id: '1', name: 'Test' }]));
  });

  it('exportBackup retourne un blob et filename', () => {
    const result = exportBackup('');
    expect(result.blob).toBeInstanceOf(Blob);
    expect(result.filename).toContain('.ffb');
  });

  it('exportBackup inclut les données', async () => {
    const result = exportBackup('');
    const text = await result.blob.text();
    const data = JSON.parse(text);
    expect(data.version).toBe('2.0');
    expect(data.data).toBeDefined();
  });
});

describe('Backup — Import', () => {
  beforeEach(() => {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('forsa_finance_'));
    keys.forEach(k => localStorage.removeItem(k));
  });

  it('importBackup avec fichier valide', async () => {
    const backupContent = JSON.stringify({
      version: '2.0',
      app: 'Forsa Finance',
      exportedAt: new Date().toISOString(),
      data: {
        'forsa_finance_test_table': [{ id: '1', name: 'Restauré' }],
      },
    });
    const file = new File([backupContent], 'test.ffb', { type: 'application/json' });
    const result = await importBackup(file);
    expect(result.tables).toBe(1);
    expect(result.records).toBe(1);
    expect(JSON.parse(localStorage.getItem('forsa_finance_test_table')!)[0].name).toBe('Restauré');
  });

  it('importBackup rejette format invalide', async () => {
    const file = new File(['invalide'], 'bad.ffb', { type: 'application/json' });
    await expect(importBackup(file)).rejects.toThrow('invalide');
  });
});
