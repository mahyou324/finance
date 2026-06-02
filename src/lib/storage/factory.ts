// Storage Factory — Choisit le meilleur adapteur disponible
import type { IStorageAdapter } from './types';
import { LocalStorageAdapter, localStorageAdapter } from './local-storage-adapter';
import { IndexedDBAdapter, indexeddDBAdapter } from './indexed-db-adapter';
import { wrapEncrypted } from './encrypted-adapter';
import { logger } from '@/lib/logger';

export type StorageType = 'localStorage' | 'indexedDB';

let currentType: StorageType = 'localStorage';
let currentAdapter: IStorageAdapter = localStorageAdapter;
let encryptionEnabled = false;

export function getStorageAdapter(): IStorageAdapter {
  return currentAdapter;
}

export function getStorageType(): StorageType {
  return currentType;
}

export function isEncryptionEnabled(): boolean {
  return encryptionEnabled;
}

export function setEncryptionEnabled(enabled: boolean): void {
  encryptionEnabled = enabled;
  const raw = currentAdapter === indexeddDBAdapter ? indexeddDBAdapter : localStorageAdapter;
  if (enabled) {
    currentAdapter = wrapEncrypted(raw);
    logger.info('[STORAGE] Chiffrement activé');
  } else {
    currentAdapter = raw;
    logger.info('[STORAGE] Chiffrement désactivé');
  }
}

export async function detectBestAdapter(): Promise<StorageType> {
  if (typeof window === 'undefined') return 'localStorage';

  // IndexedDB est presque toujours disponible dans les navigateurs modernes
  if (typeof indexedDB !== 'undefined') {
    try {
      // Test rapide
      const dbReq = indexedDB.open('__test_db__', 1);
      await new Promise<void>((resolve, reject) => {
        dbReq.onsuccess = () => { indexedDB.deleteDatabase('__test_db__'); resolve(); };
        dbReq.onerror = () => reject();
      });
      return 'indexedDB';
    } catch { return 'localStorage'; }
  }
  return 'localStorage';
}

export async function initializeStorage(forceType?: StorageType): Promise<IStorageAdapter> {
  const type = forceType || await detectBestAdapter();

  if (type === 'indexedDB') {
    try {
      await indexeddDBAdapter.runMigrations();
      currentAdapter = indexeddDBAdapter;
      currentType = 'indexedDB';
      logger.info('[STORAGE] IndexedDB initialisé');
    } catch (e) {
      logger.warn('[STORAGE] Échec IndexedDB, fallback localStorage', { error: String(e) });
      currentAdapter = localStorageAdapter;
      currentType = 'localStorage';
    }
  } else {
    currentAdapter = localStorageAdapter;
    currentType = 'localStorage';
    logger.info('[STORAGE] localStorage (fallback)');
  }

  if (encryptionEnabled) {
    currentAdapter = wrapEncrypted(currentAdapter);
    logger.info('[STORAGE] Chiffrement appliqué');
  }

  return currentAdapter;
}

export async function migrateToIndexedDB(): Promise<boolean> {
  if (currentType === 'indexedDB') return true;
  try {
    const backup = localStorageAdapter.fullBackup();
    await indexeddDBAdapter.runMigrations();
    indexeddDBAdapter.restore(backup);
    currentAdapter = indexeddDBAdapter;
    currentType = 'indexedDB';
    localStorage.setItem('forsa_finance_migrated_v2', 'true');

    if (encryptionEnabled) {
      currentAdapter = wrapEncrypted(currentAdapter);
    }

    logger.info('[STORAGE] Migration localStorage → IndexedDB réussie');
    return true;
  } catch (e) {
    logger.error('[STORAGE] Migration échouée', { error: String(e) });
    return false;
  }
}
