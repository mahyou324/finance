import { localDatabase } from './database';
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

function generateId(): string {
  return `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function logAudit(
  action: AuditEntry['action'],
  tableName: string,
  recordId: string,
  changes: Record<string, { from: any; to: any }> = {},
  userId?: string,
  userName?: string,
): void {
  try {
    const logs = getAuditLogs();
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
    // Keep max 2000 entries
    if (logs.length > 2000) logs.length = 2000;
    localStorage.setItem(AUDIT_KEY, JSON.stringify(logs));
    logger.info(`[AUDIT] ${action} → ${tableName}`, { recordId, changes: Object.keys(changes).length });
  } catch { /* stockage plein */ }
}

export function getAuditLogs(): AuditEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function getAuditLogsFiltered(filters: {
  action?: string;
  tableName?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  limit?: number;
}): AuditEntry[] {
  let logs = getAuditLogs();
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

export function clearAuditLogs(): void {
  localStorage.removeItem(AUDIT_KEY);
  logger.info('[AUDIT] Logs effacés');
}

export function getAuditStats() {
  const logs = getAuditLogs();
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
    try { const s = localStorage.getItem('forsa_session'); if (s) { const u = JSON.parse(s); return { id: u.id || 'system', name: u.first_name && u.last_name ? `${u.first_name} ${u.last_name}` : 'Système' }; } } catch {}
    return { id: 'system', name: 'Système' };
  };

  const origInsert = adapter.insert.bind(adapter);
  adapter.insert = function (tableName, record) {
    const result = origInsert(tableName, record);
    try { const s = getSession(); logAudit('create', tableName, result.id, { data: { from: null, to: record } }, s.id, s.name); } catch {}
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
    } catch {}
    return result;
  };

  const origDelete = adapter.delete.bind(adapter);
  adapter.delete = function (tableName, id) {
    const oldRecord = adapter.getRecord(tableName, id);
    const result = origDelete(tableName, id);
    try { const s = getSession(); logAudit('delete', tableName, id, { data: { from: oldRecord, to: null } }, s.id, s.name); } catch {}
    return result;
  };

  logger.info('[AUDIT] Hooks installés');
}
