const STORAGE_KEY = 'forsa_finance_encryption_salt';

function getSalt(): string {
  if (typeof window === 'undefined') return 'forsa-default-salt';
  let salt = localStorage.getItem(STORAGE_KEY);
  if (!salt) {
    salt = Array.from({ length: 16 }, () => Math.random().toString(36)[2]).join('');
    localStorage.setItem(STORAGE_KEY, salt);
  }
  return salt;
}

async function deriveKey(password: string, salt: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptData(data: string, password: string): Promise<string> {
  try {
    const salt = getSalt();
    const key = await deriveKey(password, salt);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const enc = new TextEncoder();
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      enc.encode(data)
    );
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);
    return btoa(String.fromCharCode(...combined));
  } catch {
    throw new Error('Erreur de chiffrement des données');
  }
}

export async function decryptData(encryptedBase64: string, password: string): Promise<string> {
  try {
    const salt = getSalt();
    const key = await deriveKey(password, salt);
    const combined = Uint8Array.from(atob(encryptedBase64), c => c.charCodeAt(0));
    const iv = combined.slice(0, 12);
    const data = combined.slice(12);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error('Mot de passe incorrect ou données corrompues');
  }
}

export function generateBackupFileName(): string {
  const date = new Date().toISOString().split('T')[0];
  return `forsa-finance-backup-${date}.ffb`;
}

export function getDatabaseSize(): string {
  if (typeof window === 'undefined') return '0 B';
  let total = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('forsa_finance_')) {
      total += localStorage.getItem(key)?.length || 0;
    }
  }
  const units = ['B', 'KB', 'MB'];
  let size = total;
  let unitIdx = 0;
  while (size >= 1024 && unitIdx < units.length - 1) { size /= 1024; unitIdx++; }
  return `${size.toFixed(1)} ${units[unitIdx]}`;
}
