import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

describe('Audit Trail', () => {
  beforeEach(() => { localStorage.clear(); });

  it('should return empty logs initially', async () => {
    const { getAuditLogs } = await import('../audit-trail');
    const logs = await getAuditLogs();
    expect(logs).toEqual([]);
  });

  it('should log an audit entry', async () => {
    const { logAudit, getAuditLogs } = await import('../audit-trail');
    await logAudit('create', 'invoices', 'inv-1', { total: { from: null, to: 1000 } }, 'user-1', 'John Doe');
    const logs = await getAuditLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe('create');
    expect(logs[0].tableName).toBe('invoices');
    expect(logs[0].recordId).toBe('inv-1');
    expect(logs[0].userName).toBe('John Doe');
  });

  it('should log multiple actions', async () => {
    const { logAudit, getAuditLogs } = await import('../audit-trail');
    await logAudit('create', 'clients', 'c-1');
    await logAudit('update', 'clients', 'c-1', { name: { from: 'Old', to: 'New' } });
    await logAudit('delete', 'invoices', 'inv-2');
    const logs = await getAuditLogs();
    expect(logs).toHaveLength(3);
  });

  it('should filter by action', async () => {
    const { logAudit, getAuditLogsFiltered } = await import('../audit-trail');
    await logAudit('create', 'a', '1');
    await logAudit('update', 'b', '2');
    await logAudit('delete', 'c', '3');
    const creates = await getAuditLogsFiltered({ action: 'create' });
    expect(creates).toHaveLength(1);
    expect(creates[0].action).toBe('create');
  });

  it('should filter by table name', async () => {
    const { logAudit, getAuditLogsFiltered } = await import('../audit-trail');
    await logAudit('create', 'invoices', '1');
    await logAudit('create', 'clients', '2');
    const logs = await getAuditLogsFiltered({ tableName: 'invoices' });
    expect(logs).toHaveLength(1);
  });

  it('should filter by user', async () => {
    const { logAudit, getAuditLogsFiltered } = await import('../audit-trail');
    await logAudit('create', 'a', '1', {}, 'u1', 'Alice');
    await logAudit('create', 'b', '2', {}, 'u2', 'Bob');
    const logs = await getAuditLogsFiltered({ userId: 'u1' });
    expect(logs).toHaveLength(1);
  });

  it('should search entries', async () => {
    const { logAudit, getAuditLogsFiltered } = await import('../audit-trail');
    await logAudit('create', 'invoices', 'inv-001', {}, 'u1', 'Alice');
    await logAudit('delete', 'products', 'p-001', {}, 'u2', 'Bob');
    const results = await getAuditLogsFiltered({ search: 'alice' });
    expect(results).toHaveLength(1);
    expect(results[0].userName).toBe('Alice');
  });

  it('should limit results', async () => {
    const { logAudit, getAuditLogsFiltered } = await import('../audit-trail');
    for (let i = 0; i < 10; i++) await logAudit('create', 't', `${i}`);
    const logs = await getAuditLogsFiltered({ limit: 3 });
    expect(logs).toHaveLength(3);
  });

  it('should return audit stats', async () => {
    const { logAudit, getAuditStats } = await import('../audit-trail');
    await logAudit('create', 'a', '1');
    await logAudit('create', 'b', '2');
    await logAudit('update', 'a', '1');
    await logAudit('delete', 'c', '3');
    const stats = await getAuditStats();
    expect(stats.total).toBe(4);
    expect(stats.byAction.create).toBe(2);
    expect(stats.byAction.update).toBe(1);
    expect(stats.byAction.delete).toBe(1);
    expect(stats.byTable.length).toBeGreaterThan(0);
  });

  it('should clear logs', async () => {
    const { logAudit, getAuditLogs, clearAuditLogs } = await import('../audit-trail');
    await logAudit('create', 't', '1');
    expect(await getAuditLogs()).toHaveLength(1);
    await clearAuditLogs();
    expect(await getAuditLogs()).toHaveLength(0);
  });

  it('should enforce max 2000 entries', async () => {
    const { logAudit, getAuditLogs } = await import('../audit-trail');
    for (let i = 0; i < 2100; i++) await logAudit('create', 't', `${i}`);
    const logs = await getAuditLogs();
    expect(logs.length).toBeLessThanOrEqual(2000);
  }, 120000);
});
