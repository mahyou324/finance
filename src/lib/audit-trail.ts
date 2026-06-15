import { logger } from './logger';

export interface AuditEntry {
  id: string;
  userId: string;
  userName: string;
  action: 'create' | 'update' | 'delete' | 'login' | 'logout' | 'export' | 'import' | 'backup' | 'restore' | 'settings_change';
  tableName: string;
  recordId: string;
  changes: Record<string, { from: any; to: any }>;
  ipAddress: string;
  createdAt: string;
}

const AUDIT_KEY = 'forsa_audit_logs';
const AUDIT_DERIVED_KEY = 'audit-local-key';

function getAuditKey(): string {
  let key = localStorage.getItem(AUDIT_DERIVED_KEY);
  if (!key) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    key = btoa(String.fromCharCode(...bytes));
    localStorage.setItem(AUDIT_DERIVED_KEY, key);
  }
  return key;
}

function generateId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const rand = btoa(String.fromCharCode(...bytes)).slice(0, 6).replace(/[+/=]/g, 'x');
  return `audit-${Date.now()}-${rand}`;
}

async function encryptAuditLogs(logs: AuditEntry[]): Promise<void> {
  const { encryptAtRest } = await import('./security');
  const encrypted = await encryptAtRest(JSON.stringify(logs), getAuditKey());
  localStorage.setItem(AUDIT_KEY, encrypted);
}

async function decryptAuditLogs(raw: string): Promise<AuditEntry[]> {
  const { decryptAtRest } = await import('./security');
  const decrypted = await decryptAtRest(raw, getAuditKey());
  try { return JSON.parse(decrypted); } catch { return []; }
}

export async function logAudit(
  action: AuditEntry['action'],
  tableName: string,
  recordId: string,
  changes: Record<string, { from: any; to: any }> = {},
  userId?: string,
  userName?: string,
): Promise<void> {
  try {
    const logs = await getAuditLogs();
    const entry: AuditEntry = {
      id: generateId(),
      userId: userId || 'system',
      userName: userName || 'Système',
      action,
      tableName,
      recordId,
      changes,
      ipAddress: typeof window !== 'undefined' ? window.location.hostname : 'local',
      createdAt: new Date().toISOString(),
    };
    logs.unshift(entry);
    if (logs.length > 2000) logs.length = 2000;
    await encryptAuditLogs(logs);
    logger.info(`[AUDIT] ${action} → ${tableName}`, { recordId, changes: Object.keys(changes).length });
  } catch { /* stockage plein */ }
}

export async function getAuditLogs(): Promise<AuditEntry[]> {
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    if (!raw) return [];
    if (raw.startsWith('[')) return JSON.parse(raw);
    return await decryptAuditLogs(raw);
  } catch { return []; }
}

export async function getAuditLogsFiltered(filters: {
  action?: string;
  tableName?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  limit?: number;
}): Promise<AuditEntry[]> {
  let logs = await getAuditLogs();
  if (filters.action) logs = logs.filter(l => l.action === filters.action);
  if (filters.tableName) logs = logs.filter(l => l.tableName === filters.tableName);
  if (filters.userId) logs = logs.filter(l => l.userId === filters.userId);
  if (filters.startDate) logs = logs.filter(l => l.createdAt >= filters.startDate!);
  if (filters.endDate) logs = logs.filter(l => l.createdAt <= filters.endDate!);
  if (filters.search) {
    const q = filters.search.toLowerCase();
    logs = logs.filter(l => l.tableName.toLowerCase().includes(q) || l.userName.toLowerCase().includes(q) || l.recordId.toLowerCase().includes(q) || l.action.toLowerCase().includes(q));
  }
  if (filters.limit) logs = logs.slice(0, filters.limit);
  return logs;
}

export async function clearAuditLogs(): Promise<void> {
  localStorage.removeItem(AUDIT_KEY);
  logger.info('[AUDIT] Logs effacés');
}

export async function getAuditStats() {
  const logs = await getAuditLogs();
  return {
    total: logs.length,
    byAction: {
      create: logs.filter(l => l.action === 'create').length,
      update: logs.filter(l => l.action === 'update').length,
      delete: logs.filter(l => l.action === 'delete').length,
      login: logs.filter(l => l.action === 'login').length,
      export: logs.filter(l => l.action === 'export').length,
    },
    byTable: [...new Set(logs.map(l => l.tableName))].map(t => ({ table: t, count: logs.filter(l => l.tableName === t).length })),
    last24h: logs.filter(l => new Date(l.createdAt) > new Date(Date.now() - 24 * 60 * 60 * 1000)).length,
  };
}

// Hook into LocalDatabase operations via adapter proxy
export async function installAuditHooks(): Promise<void> {
  if (typeof window === 'undefined') return;
  const { getStorageAdapter } = await import('./storage/factory');
  const adapter = getStorageAdapter();
  
  const getSession = (): { id: string; name: string } => {
    try { const s = localStorage.getItem('forsa_session'); if (s) { const u = JSON.parse(s); return { id: u.id || 'system', name: u.first_name && u.last_name ? `${u.first_name} ${u.last_name}` : 'Système' }; } } catch { /* session non disponible */ }
    return { id: 'system', name: 'Système' };
  };

  const origInsert = adapter.insert.bind(adapter);
  adapter.insert = function (tableName, record) {
    const result = origInsert(tableName, record);
    try { const s = getSession(); logAudit('create', tableName, result.id, { data: { from: null, to: record } }, s.id, s.name); } catch (e) { logger.warn('[AUDIT] Échec audit create', { error: String(e) }); }
    return result;
  };

  const origUpdate = adapter.update.bind(adapter);
  adapter.update = function (tableName, id, changes) {
    const oldRecord = adapter.getRecord(tableName, id);
    const result = origUpdate(tableName, id, changes);
    try {
      const s = getSession();
      const diff: Record<string, { from: any; to: any }> = {};
      if (oldRecord) for (const k of Object.keys(changes)) {
        if (k === 'updated_at') continue;
        if (oldRecord[k] !== changes[k]) diff[k] = { from: oldRecord[k], to: changes[k] };
      }
      if (Object.keys(diff).length > 0) logAudit('update', tableName, id, diff, s.id, s.name);
    } catch (e) { logger.warn('[AUDIT] Échec audit update', { error: String(e) }); }
    return result;
  };

  const origDelete = adapter.delete.bind(adapter);
  adapter.delete = function (tableName, id) {
    const oldRecord = adapter.getRecord(tableName, id);
    const result = origDelete(tableName, id);
    try { const s = getSession(); logAudit('delete', tableName, id, { data: { from: oldRecord, to: null } }, s.id, s.name); } catch (e) { logger.warn('[AUDIT] Échec audit delete', { error: String(e) }); }
    return result;
  };

  logger.info('[AUDIT] Hooks installés');
}
