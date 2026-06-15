// Système d'authentification local — utilitaire de hachage, sessions, permissions
import { ROLE_PERMISSIONS, type UserRole, type Permission } from './config';
import type { User, Company } from '@/types';
import { localDatabase } from './database';

// ── Password Hashing (PBKDF2 with SHA-512, 600K iterations) ──

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-512' },
    key, 256
  );
  const saltB64 = btoa(String.fromCharCode(...salt));
  const hashB64 = btoa(String.fromCharCode(...new Uint8Array(bits)));
  return `${saltB64}:${hashB64}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;

  // Detect legacy SHA-256 format (hex:hex)
  if (/^[0-9a-f]{32}:[0-9a-f]{64}$/i.test(stored)) {
    const [saltHex, hashHex] = parts;
    const encoder = new TextEncoder();
    const data = encoder.encode(saltHex + password);
    const hash = await crypto.subtle.digest('SHA-256', data);
    const computedHex = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    return computedHex === hashHex;
  }

  // PBKDF2 format (base64:base64)
  const [saltB64, hashB64] = parts;
  const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0));
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-512' },
    key, 256
  );
  const computedB64 = btoa(String.fromCharCode(...new Uint8Array(bits)));
  return computedB64 === hashB64;
}

// ── Session Management ──

const SESSION_KEY = 'forsa_session';

export interface SessionData {
  userId: string;
  token: string;
  expiresAt: number;
}

export async function createSessionToken(userId: string): Promise<string> {
  const timestamp = Date.now().toString();
  const random = crypto.getRandomValues(new Uint8Array(32));
  const randomStr = btoa(String.fromCharCode(...random));
  const encoder = new TextEncoder();
  const data = encoder.encode(userId + timestamp + randomStr);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

function getDeviceKey(): string {
  let key = localStorage.getItem('forsa_device_key');
  if (!key) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    key = btoa(String.fromCharCode(...bytes));
    localStorage.setItem('forsa_device_key', key);
  }
  return key;
}

export async function getStoredSession(): Promise<SessionData | null> {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    let json: string;
    if (raw.startsWith('{')) {
      json = raw;
    } else {
      const { decryptAtRest } = await import('./security');
      json = await decryptAtRest(raw, getDeviceKey());
    }
    const session: SessionData = JSON.parse(json);
    if (Date.now() > session.expiresAt) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function setStoredSession(userId: string, token: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const session = JSON.stringify({ userId, token, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
  try {
    const { encryptAtRest } = await import('./security');
    const encrypted = await encryptAtRest(session, getDeviceKey());
    localStorage.setItem(SESSION_KEY, encrypted);
  } catch {
    clearStoredSession();
    throw new Error('Erreur lors du chiffrement de la session');
  }
}

export async function clearStoredSession(): Promise<void> {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(SESSION_KEY);
}

// ── User Accessors (via localDatabase pour compatibilité IndexedDB) ──

function getUsersTable(): any[] {
  if (typeof window === 'undefined') return [];
  try {
    return localDatabase.findAll('users') as any[];
  } catch {
    return [];
  }
}

export function getStoredUsersCount(): number {
  return getUsersTable().filter((u: any) => u.password && typeof u.password === 'string' && u.password.includes(':')).length;
}

export function getStoredUserByEmail(email: string): any | null {
  return getUsersTable().find((u: any) => u.email === email) || null;
}

export function getStoredUserById(id: string): any | null {
  return getUsersTable().find((u: any) => u.id === id) || null;
}

// ── Permission Helpers ──

export function hasPermission(user: User | null, permission: Permission): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return user.permissions.includes(permission);
}

export function hasRole(user: User | null, role: UserRole): boolean {
  if (!user) return false;
  return user.role === role;
}

export function hasAnyRole(user: User | null, roles: UserRole[]): boolean {
  if (!user) return false;
  return roles.includes(user.role);
}

export function getUserPermissions(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}

export function canAccessResource(user: User | null, requiredPermission: Permission): boolean {
  return hasPermission(user, requiredPermission);
}

// ── Auth Functions (direct localStorage-based) ──

export async function signIn(email: string, password: string): Promise<{ user: User | null; error: string | null }> {
  try {
    const stored = getStoredUserByEmail(email);
    if (!stored || !stored.password) {
      return { user: null, error: 'Identifiants invalides' };
    }
    const valid = await verifyPassword(password, stored.password);
    if (!valid) return { user: null, error: 'Identifiants invalides' };
    if (stored.is_active === false) return { user: null, error: 'Compte désactivé' };
    const token = await createSessionToken(stored.id);
    await setStoredSession(stored.id, token);
    return {
      user: {
        id: stored.id, email: stored.email, first_name: stored.first_name,
        last_name: stored.last_name, avatar_url: stored.avatar_url || undefined,
        role: stored.role, permissions: stored.permissions, company_id: stored.company_id,
        is_active: stored.is_active ?? true, last_login: new Date().toISOString(),
        phone: stored.phone || undefined, address: stored.address || undefined,
        created_at: stored.created_at, updated_at: new Date().toISOString(),
      },
      error: null,
    };
  } catch {
    return { user: null, error: 'Erreur de connexion' };
  }
}

export async function signOut(): Promise<{ error: string | null }> {
  try {
    await clearStoredSession();
    return { error: null };
  } catch {
    return { error: 'Erreur de déconnexion' };
  }
}

export async function getCurrentUser(): Promise<User | null> {
  const session = await getStoredSession();
  if (!session) return null;
  const stored = getStoredUserById(session.userId);
  if (!stored) { await clearStoredSession(); return null; }
  return {
    id: stored.id, email: stored.email, first_name: stored.first_name,
    last_name: stored.last_name, avatar_url: stored.avatar_url || undefined,
    role: stored.role, permissions: stored.permissions, company_id: stored.company_id,
    is_active: stored.is_active ?? true, last_login: stored.last_login,
    phone: stored.phone || undefined, address: stored.address || undefined,
    created_at: stored.created_at, updated_at: stored.updated_at,
  };
}

export async function getUser(): Promise<User | null> {
  return getCurrentUser();
}

export async function isUserAuthenticated(): Promise<boolean> {
  return (await getStoredSession()) !== null;
}

export async function requireAuth(): Promise<User | null> {
  const session = await getStoredSession();
  if (!session) return null;
  const { password, ...userData } = getStoredUserById(session.userId) || { password: '' };
  if (!userData.id) return null;
  return userData as User;
}

export async function requirePermission(permission: Permission): Promise<User | null> {
  const user = await requireAuth();
  if (!user || !hasPermission(user, permission)) return null;
  return user;
}

export async function requireRole(role: UserRole): Promise<User | null> {
  const user = await requireAuth();
  if (!user || !hasRole(user, role)) return null;
  return user;
}

// ── Company Functions ──

export async function getUserCompany(userId: string): Promise<Company | null> {
  if (typeof window === 'undefined') return null;
  try {
    const stored = getStoredUserById(userId);
    if (!stored) return null;
    const raw = localStorage.getItem('forsa_finance_companies');
    const companies = raw ? JSON.parse(raw) : [];
    return companies.find((c: any) => c.id === stored.company_id) || null;
  } catch {
    return null;
  }
}

export async function getAllUsers(): Promise<User[]> {
  if (typeof window === 'undefined') return [];
  try {
    return getUsersTable().map((u: any) => ({
      id: u.id, email: u.email, first_name: u.first_name, last_name: u.last_name,
      avatar_url: u.avatar_url || undefined, role: u.role, permissions: u.permissions,
      company_id: u.company_id, is_active: u.is_active ?? true, last_login: u.last_login,
      phone: u.phone || undefined, address: u.address || undefined,
      created_at: u.created_at, updated_at: u.updated_at,
    }));
  } catch {
    return [];
  }
}

// ── Compatibility Functions ──

export async function getSession() {
  const session = await getStoredSession();
  if (!session) return null;
  const user = await getCurrentUser();
  if (!user) return null;
  return { user, access_token: session.token, refresh_token: session.token };
}

export async function isAuthenticated() {
  return !!(await getSession());
}

export function getRolePermissions(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}
