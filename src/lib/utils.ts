import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { logger } from './logger';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const STORAGE_QUOTA_WARNED_KEY = 'forsa_storage_quota_warned';

export function getStorageSize(): { used: number; limit: number; percent: number } {
  const limit = 5 * 1024 * 1024;
  let used = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key) {
      const val = localStorage.getItem(key);
      if (val) used += key.length + val.length;
    }
  }
  return { used, limit, percent: Math.round((used / limit) * 100) };
}

export function checkStorageHealth(): { ok: boolean; message?: string } {
  try {
    const testKey = 'forsa_storage_test';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return { ok: true };
  } catch {
    const warned = localStorage.getItem(STORAGE_QUOTA_WARNED_KEY);
    if (!warned) {
      try {
        localStorage.setItem(STORAGE_QUOTA_WARNED_KEY, '1');
      } catch { /* échec silencieux attendu */ }
    }
    logger.error('[STORAGE] Quota dépassé');
    return {
      ok: false,
      message: 'L\'espace de stockage local est saturé. Veuillez libérer de l\'espace ou exporter vos données depuis la page Sécurité.'
    };
  }
}

export function safeStorageGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function safeStorageSet(key: string, value: any): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    logger.error('[STORAGE] Écriture impossible', { key });
    return false;
  }
}

export function safeStorageRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch { /* échec silencieux attendu */ }
}

export function withStorageCheck<T>(fn: () => T): T {
  const health = checkStorageHealth();
  if (!health.ok) {
    throw new Error(health.message);
  }
  return fn();
}
