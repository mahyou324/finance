// Enterprise Security — Chiffrement, MFA, CSP, Secret Manager
import { logger } from './logger';

// ==========================================
// AES-256-GCM Encryption/Decryption at rest
// ==========================================

function getMasterKey(): string {
  if (typeof window !== 'undefined') {
    let key = localStorage.getItem('forsa_master_key');
    if (!key) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      key = btoa(String.fromCharCode(...bytes));
      localStorage.setItem('forsa_master_key', key);
    }
    return key;
  }
  const envKey = process.env.ENCRYPTION_KEY;
  if (!envKey || envKey === 'forsa-master-key-default') {
    throw new Error('[SECURITY] Variable ENCRYPTION_KEY non définie sur le serveur');
  }
  return envKey;
}

async function getEncryptionKey(masterKey?: string): Promise<CryptoKey> {
  const keyMaterial = masterKey || getMasterKey();
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const keyData = await crypto.subtle.importKey('raw', encoder.encode(keyMaterial), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-512' },
    keyData,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptAtRest(plaintext: string, masterKey?: string): Promise<string> {
  try {
    const key = await getEncryptionKey(masterKey);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);
    return btoa(String.fromCharCode(...combined));
  } catch (e) {
    logger.error('[SECURITY] Chiffrement échoué', { error: String(e) });
    throw new Error('Erreur de chiffrement des données');
  }
}

export async function decryptAtRest(ciphertext: string, masterKey?: string): Promise<string> {
  try {
    const key = await getEncryptionKey(masterKey);
    const combined = new Uint8Array(atob(ciphertext).split('').map(c => c.charCodeAt(0)));
    const iv = combined.slice(0, 12);
    const data = combined.slice(12);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return new TextDecoder().decode(decrypted);
  } catch (e) {
    logger.error('[SECURITY] Déchiffrement échoué', { error: String(e) });
    throw new Error('Erreur de déchiffrement des données');
  }
}

// ==========================================
// PBKDF2 Password Hashing (remplace SHA-256)
// ==========================================

export async function hashPasswordPBKDF2(password: string, salt?: string): Promise<{ hash: string; salt: string }> {
  const encoder = new TextEncoder();
  const saltBytes = salt ? encoder.encode(salt) : crypto.getRandomValues(new Uint8Array(32));
  const saltString = btoa(String.fromCharCode(...new Uint8Array(saltBytes)));

  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 600000, hash: 'SHA-512' },
    key, 256
  );

  const hash = btoa(String.fromCharCode(...new Uint8Array(bits)));
  return { hash, salt: saltString };
}

export async function verifyPasswordPBKDF2(password: string, storedHash: string, storedSalt: string): Promise<boolean> {
  const { hash } = await hashPasswordPBKDF2(password, storedSalt);
  return hash === storedHash;
}

// ==========================================
// MFA / TOTP Service
// ==========================================

export function generateTOTPSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return btoa(String.fromCharCode(...bytes)).slice(0, 32);
}

export function generateTOTPQRURI(secret: string, email: string, issuer: string = 'Forsa Finance'): string {
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(email)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

export function generateBackupCodes(count: number = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto.getRandomValues(new Uint8Array(4));
    const part1 = Array.from(bytes.slice(0, 2), b => (b % 10).toString()).join('');
    const part2 = Array.from(bytes.slice(2, 4), b => (b % 10).toString()).join('');
    codes.push(`${part1}-${part2}`);
  }
  return codes;
}

// ==========================================
// CSP Policy Generator
// ==========================================

export function generateCSP(nonce?: string): string {
  const policies = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${nonce ? ` 'nonce-${nonce}'` : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' ws: wss: http://localhost:9003",
    "font-src 'self' data:",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
  ];
  return policies.join('; ');
}

// ==========================================
// Secret Manager
// ==========================================

const SECRET_STORE_KEY = 'forsa_encrypted_secrets';

export class SecretManager {
  private masterPassword: string;

  constructor(masterPassword?: string) {
    this.masterPassword = masterPassword || getMasterKey();
  }

  async setSecret(key: string, value: string): Promise<void> {
    const store = this.getStore();
    store[key] = await encryptAtRest(value, this.masterPassword);
    localStorage.setItem(SECRET_STORE_KEY, JSON.stringify(store));
  }

  async getSecret(key: string): Promise<string | null> {
    const store = this.getStore();
    if (!store[key]) return null;
    return decryptAtRest(store[key], this.masterPassword);
  }

  deleteSecret(key: string): void {
    const store = this.getStore();
    delete store[key];
    localStorage.setItem(SECRET_STORE_KEY, JSON.stringify(store));
  }

  private getStore(): Record<string, string> {
    try { return JSON.parse(localStorage.getItem(SECRET_STORE_KEY) || '{}'); } catch { return {}; }
  }
}

// ==========================================
// Tamper Detection
// ==========================================

export function computeDataChecksum(): string {
  let checksum = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('forsa_finance_') && !key.includes('_backup_')) {
      const val = localStorage.getItem(key) || '';
      for (let j = 0; j < val.length; j++) {
        checksum = ((checksum << 5) - checksum) + val.charCodeAt(j);
        checksum |= 0;
      }
    }
  }
  return checksum.toString(16);
}

export async function storeIntegrityHash(): Promise<void> {
  const hash = computeDataChecksum();
  const encrypted = await encryptAtRest(hash, 'integrity-check');
  localStorage.setItem('forsa_data_integrity', encrypted);
}

export async function verifyIntegrity(): Promise<boolean> {
  try {
    const stored = localStorage.getItem('forsa_data_integrity');
    if (!stored) return true;
    const expected = await decryptAtRest(stored, 'integrity-check');
    const actual = computeDataChecksum();
    return expected === actual;
  } catch { return true; }
}

// ==========================================
// RBAC Enhancement
// ==========================================

export const ENTERPRISE_ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  MANAGER: 'manager',
  ACCOUNTANT: 'accountant',
  HR_MANAGER: 'hr_manager',
  EMPLOYEE: 'employee',
  VIEWER: 'viewer',
  AUDITOR: 'auditor',
} as const;

export const ENTERPRISE_PERMISSIONS = {
  // Audit
  VIEW_AUDIT: 'view_audit',
  EXPORT_AUDIT: 'export_audit',
  DELETE_AUDIT: 'delete_audit',

  // Security
  MANAGE_MFA: 'manage_mfa',
  MANAGE_USERS: 'manage_users',
  MANAGE_ROLES: 'manage_roles',
  VIEW_SECURITY: 'view_security',

  // API
  MANAGE_API_KEYS: 'manage_api_keys',
  MANAGE_WEBHOOKS: 'manage_webhooks',

  // Data
  EXPORT_DATA: 'export_data',
  IMPORT_DATA: 'import_data',
  DELETE_DATA: 'delete_data',
} as const;
