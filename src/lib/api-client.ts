'use client';

let backendAvailable = false;
let backendCheckDone = false;
const API_BASE = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL
  ? process.env.NEXT_PUBLIC_API_URL
  : (typeof window !== 'undefined' && (window as any).__NEXT_PUBLIC_API_URL__)
    ? (window as any).__NEXT_PUBLIC_API_URL__
    : 'http://127.0.0.1:9003';

let accessToken: string | null = null;
let refreshToken: string | null = null;

export const TOKEN_KEYS = {
  access: 'forsa_jwt_access',
  refresh: 'forsa_jwt_refresh',
};

export function loadTokens(): { access: string | null; refresh: string | null } {
  if (typeof window === 'undefined') return { access: null, refresh: null };
  const access = localStorage.getItem(TOKEN_KEYS.access);
  const refresh = localStorage.getItem(TOKEN_KEYS.refresh);
  return { access, refresh };
}

export function saveTokens(access: string, refresh: string): void {
  if (typeof window === 'undefined') return;
  accessToken = access;
  refreshToken = refresh;
  localStorage.setItem(TOKEN_KEYS.access, access);
  localStorage.setItem(TOKEN_KEYS.refresh, refresh);
}

export function clearTokens(): void {
  accessToken = null;
  refreshToken = null;
  if (typeof window !== 'undefined') {
    localStorage.removeItem(TOKEN_KEYS.access);
    localStorage.removeItem(TOKEN_KEYS.refresh);
  }
}

async function checkBackend(): Promise<boolean> {
  if (backendCheckDone) return backendAvailable;
  try {
    const res = await fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(2000) });
    backendAvailable = res.ok;
  } catch { backendAvailable = false; }
  backendCheckDone = true;
  return backendAvailable;
}

export function resetBackendCheck(): void {
  backendCheckDone = false;
  backendAvailable = false;
}

async function refreshAccessToken(): Promise<boolean> {
  const rt = refreshToken || loadTokens().refresh;
  if (!rt) return false;
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    });
    if (!res.ok) { clearTokens(); return false; }
    const json = await res.json();
    if (json.success) {
      saveTokens(json.data.token, json.data.refreshToken);
      return true;
    }
    clearTokens();
    return false;
  } catch {
    clearTokens();
    return false;
  }
}

async function apiCall<T>(method: string, path: string, body?: any, authenticated = false): Promise<{ success: boolean; data?: T; error?: string; status?: number }> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authenticated) {
      let token = accessToken || loadTokens().access;
      if (!token) {
        const refreshed = await refreshAccessToken();
        if (!refreshed) return { success: false, error: 'Non authentifié', status: 401 };
        token = accessToken || loadTokens().access;
      }
      headers['Authorization'] = `Bearer ${token}`;
    }
    const opts: RequestInit = { method, headers };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${API_BASE}${path}`, opts);
    const data = await res.json();
    if (authenticated && res.status === 401 && (refreshToken || loadTokens().refresh)) {
      const refreshed = await refreshAccessToken();
      if (refreshed) return apiCall(method, path, body, true);
    }
    return { ...data, status: res.status };
  } catch (e: any) {
    return { success: false, error: e.message, status: 0 };
  }
}

export interface DatabaseRecord {
  id?: string;
  [key: string]: any;
}

export class APIClient {
  private prefix = 'forsa_finance_';
  private localStorage: Storage;

  constructor() {
    this.localStorage = typeof window !== 'undefined' ? window.localStorage : null as any;
    const tokens = loadTokens();
    accessToken = tokens.access;
    refreshToken = tokens.refresh;
  }

  private async isBackendAlive(): Promise<boolean> { return checkBackend(); }

  // ---- Auth methods ----
  async login(email: string, password: string): Promise<{ success: boolean; data?: any; error?: string }> {
    if (!(await this.isBackendAlive())) return { success: false, error: 'Backend indisponible' };
    const res = await apiCall<any>('POST', '/api/v1/auth/login', { email, password });
    if (res.success && res.data) {
      const d = res.data as any;
      if (d.requires2fa) return { success: true, data: { requires2fa: true, userId: d.userId } };
      saveTokens(d.token, d.refreshToken);
      return { success: true, data: d.user };
    }
    return { success: false, error: res.error || 'Échec de connexion' };
  }

  async register(data: any): Promise<{ success: boolean; data?: any; error?: string }> {
    if (!(await this.isBackendAlive())) return { success: false, error: 'Backend indisponible' };
    const res = await apiCall<any>('POST', '/api/v1/auth/register', data);
    if (res.success && res.data) {
      const d = res.data as any;
      saveTokens(d.token, d.refreshToken);
      return { success: true, data: d.user };
    }
    return { success: false, error: res.error || 'Échec inscription' };
  }

  async logout(): Promise<void> {
    const rt = refreshToken || loadTokens().refresh;
    if (rt) await apiCall('POST', '/api/v1/auth/logout', { refreshToken: rt });
    clearTokens();
  }

  async me(): Promise<any> {
    if (!(await this.isBackendAlive())) return null;
    const res = await apiCall('GET', '/api/v1/auth/me', undefined, true);
    return res.success ? res.data : null;
  }

  // ---- 2FA methods ----
  async setup2FA(): Promise<any> {
    const res = await apiCall('POST', '/api/v1/auth/2fa/setup', undefined, true);
    return res.success ? res.data : null;
  }

  async verify2FA(token: string): Promise<boolean> {
    const res = await apiCall('POST', '/api/v1/auth/2fa/verify', { token }, true);
    return res.success;
  }

  async disable2FA(password: string): Promise<boolean> {
    const res = await apiCall('POST', '/api/v1/auth/2fa/disable', { password }, true);
    return res.success;
  }

  async check2FAStatus(): Promise<any> {
    const res = await apiCall('GET', '/api/v1/auth/2fa/status', undefined, true);
    return res.success ? res.data : null;
  }

  async validate2FA(userId: string, token: string): Promise<any> {
    const res = await apiCall('POST', '/api/v1/auth/2fa/validate', { userId, token });
    return res;
  }

  // ---- CRUD (backend first, localStorage fallback) ----
  async getTable<T = DatabaseRecord>(tableName: string): Promise<T[]> {
    if (await this.isBackendAlive()) {
      const res = await apiCall<T[]>('GET', `/api/v1/${tableName}`, undefined, true);
      if (res.success && res.data) return res.data;
    }
    return this.getTableSync<T>(tableName);
  }

  async insert<T = DatabaseRecord>(tableName: string, record: T): Promise<T> {
    if (await this.isBackendAlive()) {
      const res = await apiCall<T>('POST', `/api/v1/${tableName}`, record, true);
      if (res.success && res.data) { this.notifyChange('insert', tableName, [res.data]); return res.data; }
    }
    const records = JSON.parse(this.localStorage.getItem(`${this.prefix}${tableName}`) || '[]');
    const newRecord = { ...record as any, id: (record as any)?.id || crypto.randomUUID() };
    records.push(newRecord);
    this.localStorage.setItem(`${this.prefix}${tableName}`, JSON.stringify(records));
    this.notifyChange('insert', tableName, records);
    return newRecord;
  }

  async update<T = DatabaseRecord>(tableName: string, id: string, updates: Partial<T>): Promise<T | null> {
    if (await this.isBackendAlive()) {
      const res = await apiCall<T>('PUT', `/api/v1/${tableName}/${id}`, updates, true);
      if (res.success && res.data) { this.notifyChange('update', tableName, [res.data]); return res.data; }
    }
    const records = JSON.parse(this.localStorage.getItem(`${this.prefix}${tableName}`) || '[]');
    const idx = records.findIndex((r: any) => r.id === id);
    if (idx === -1) return null;
    records[idx] = { ...records[idx], ...updates };
    this.localStorage.setItem(`${this.prefix}${tableName}`, JSON.stringify(records));
    this.notifyChange('update', tableName, records);
    return records[idx];
  }

  async delete(tableName: string, id: string): Promise<boolean> {
    if (await this.isBackendAlive()) {
      const res = await apiCall('DELETE', `/api/v1/${tableName}/${id}`, undefined, true);
      if (res.success) { this.notifyChange('delete', tableName, []); return true; }
    }
    const records = JSON.parse(this.localStorage.getItem(`${this.prefix}${tableName}`) || '[]');
    const filtered = records.filter((r: any) => r.id !== id);
    if (filtered.length === records.length) return false;
    this.localStorage.setItem(`${this.prefix}${tableName}`, JSON.stringify(filtered));
    this.notifyChange('delete', tableName, filtered);
    return true;
  }

  async findById<T = DatabaseRecord>(tableName: string, id: string): Promise<T | null> {
    const records = await this.getTable<T>(tableName);
    return (records as any[]).find(r => r.id === id) || null;
  }

  async findAll<T = DatabaseRecord>(tableName: string, filters?: Record<string, any>): Promise<T[]> {
    let records = await this.getTable<T>(tableName);
    if (filters) records = (records as any[]).filter(r => Object.entries(filters).every(([k, v]) => r[k] === v)) as any;
    return records;
  }

  async stats(): Promise<any> {
    if (await this.isBackendAlive()) {
      const res = await apiCall('GET', '/api/v1/stats', undefined, true);
      if (res.success && res.data) return res.data;
    }
    return null;
  }

  async backup(): Promise<any> {
    if (await this.isBackendAlive()) {
      const res = await apiCall('GET', '/api/v1/backup', undefined, true);
      if (res.success) return res.data;
    }
    return null;
  }

  async getEmailConfig(): Promise<any> {
    if (!(await this.isBackendAlive())) return null;
    const res = await apiCall('GET', '/api/v1/email/smtp', undefined, true);
    return res.success ? res.data : null;
  }

  async saveEmailConfig(config: any): Promise<boolean> {
    const res = await apiCall('PUT', '/api/v1/email/smtp', config, true);
    return res.success;
  }

  async testEmail(email: string): Promise<boolean> {
    const res = await apiCall('POST', '/api/v1/email/test', { email }, true);
    return res.success;
  }

  async getWebhooks(): Promise<any[]> {
    if (!(await this.isBackendAlive())) return [];
    const res = await apiCall<any>('GET', '/api/v1/webhooks', undefined, true);
    return res.success && res.data ? res.data : [];
  }

  async createWebhook(data: any): Promise<any> {
    const res = await apiCall('POST', '/api/v1/webhooks', data, true);
    return res.success ? res.data : null;
  }

  async deleteWebhook(id: string): Promise<boolean> {
    const res = await apiCall('DELETE', `/api/v1/webhooks/${id}`, undefined, true);
    return res.success;
  }

  async testWebhook(id: string): Promise<{ success: boolean; error?: string }> {
    const res = await apiCall('POST', `/api/v1/webhooks/${id}/test`, undefined, true);
    return res;
  }

  async getWebhookEvents(): Promise<string[]> {
    const res = await apiCall<string[]>('GET', '/api/v1/webhooks/events');
    return res.success && res.data ? res.data : [];
  }

  async getAdminStats(): Promise<any> {
    const res = await apiCall('GET', '/api/v1/admin/stats', undefined, true);
    return res.success ? res.data : null;
  }

  async getAuditLogs(params?: any): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    const res = await apiCall('GET', `/api/v1/admin/audit-logs${qs}`, undefined, true);
    return res.success ? res : { data: [], total: 0 };
  }

  async getSystemHealth(): Promise<any[]> {
    const res = await apiCall<any>('GET', '/api/v1/admin/system-health', undefined, true);
    return res.success && res.data ? res.data : [];
  }

  async runCleanup(type: string): Promise<any> {
    const res = await apiCall('POST', '/api/v1/admin/cleanup', { type }, true);
    return res.success ? res.data : null;
  }

  private notifyChange(event: string, tableName: string, data: any): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('forsa-db-changed', { detail: { event, table: tableName, data } }));
    }
  }

  getTableSync<T = DatabaseRecord>(tableName: string): T[] {
    try {
      const raw = this.localStorage.getItem(`${this.prefix}${tableName}`);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  setTableSync(tableName: string, records: DatabaseRecord[]): void {
    try { this.localStorage.setItem(`${this.prefix}${tableName}`, JSON.stringify(records)); } catch { /* plein */ }
    this.notifyChange('update', tableName, records);
  }
}

export const apiClient = new APIClient();
