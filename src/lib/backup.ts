import { encryptData, decryptData, generateBackupFileName } from './crypto';
import { logger } from './logger';

const DB_PREFIX = 'forsa_finance_';

export function exportBackup(password: string): { blob: Blob; filename: string } {
  const data: Record<string, any> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(DB_PREFIX)) {
      try {
        data[key] = JSON.parse(localStorage.getItem(key) || '[]');
      } catch {
        data[key] = localStorage.getItem(key);
      }
    }
  }

  const backup = {
    version: '2.0',
    app: 'Forsa Finance',
    exportedAt: new Date().toISOString(),
    data,
  };

  const json = JSON.stringify(backup);
  const filename = generateBackupFileName();
  const blob = new Blob([json], { type: 'application/json' });
  logger.info(`Backup exported: ${Object.keys(data).length} tables`);

  return { blob, filename };
}

export async function exportEncryptedBackup(password: string): Promise<{ blob: Blob; filename: string }> {
  const { blob, filename } = exportBackup('');

  try {
    const text = await blob.text();
    const encrypted = await encryptData(text, password);
    const encBlob = new Blob([encrypted], { type: 'application/octet-stream' });
    const encFilename = filename.replace('.ffb', '.ffb.enc');
    return { blob: encBlob, filename: encFilename };
  } catch (error) {
    logger.error('Encrypted backup failed', { error });
    throw new Error('Échec du chiffrement de la sauvegarde');
  }
}

export async function importBackup(file: File, password?: string): Promise<{ tables: number; records: number }> {
  try {
    let text: string;

    if (password) {
      const buffer = await file.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
      text = await decryptData(base64, password);
    } else {
      text = await file.text();
    }

    const backup = JSON.parse(text);

    if (!backup.version || !backup.data) {
      throw new Error('Format de sauvegarde invalide');
    }

    let totalRecords = 0;
    const tableCount = Object.keys(backup.data).length;

    for (const [key, value] of Object.entries(backup.data)) {
      localStorage.setItem(key, JSON.stringify(value));
      const records = Array.isArray(value) ? value.length : 1;
      totalRecords += records;
    }

    logger.info(`Backup imported: ${tableCount} tables, ${totalRecords} records`);
    return { tables: tableCount, records: totalRecords };
  } catch (error: any) {
    if (error.message.includes('Mot de passe incorrect')) throw error;
    logger.error('Backup import failed', { error });
    throw new Error('Fichier de sauvegarde invalide ou corrompu');
  }
}

let autoBackupIntervalId: ReturnType<typeof setInterval> | null = null;

export function scheduleAutoBackup(intervalMs: number | boolean = 3600000): () => void {
  if (autoBackupIntervalId !== null) { clearInterval(autoBackupIntervalId); autoBackupIntervalId = null; }
  if (typeof intervalMs === 'boolean' && !intervalMs) return () => {};
  const ms = typeof intervalMs === 'boolean' ? 3600000 : intervalMs;
  autoBackupIntervalId = setInterval(() => {
    try {
      const { blob, filename } = exportBackup('');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      logger.info(`Auto-backup completed: ${filename}`);
    } catch (error) {
      logger.error('Auto-backup failed', { error });
    }
  }, ms);
  return () => { if (autoBackupIntervalId !== null) { clearInterval(autoBackupIntervalId); autoBackupIntervalId = null; } };
}

export function getBackupHistory(): Array<{ date: string; size: string }> {
  if (typeof window === 'undefined') return [];
  const history = localStorage.getItem('forsa_finance_backup_history');
  return history ? JSON.parse(history) : [];
}

export function clearBackupHistory(): void {
  localStorage.removeItem('forsa_finance_backup_history');
}
