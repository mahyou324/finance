async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-512' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptData(data: string, password: string): Promise<string> {
  try {
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const key = await deriveKey(password, salt);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const enc = new TextEncoder();
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      enc.encode(data)
    );
    const combined = new Uint8Array(1 + iv.length + encrypted.byteLength + salt.length);
    combined.set([salt.length]);
    combined.set(salt, 1);
    combined.set(iv, 1 + salt.length);
    combined.set(new Uint8Array(encrypted), 1 + salt.length + iv.length);
    return btoa(String.fromCharCode(...combined));
  } catch {
    throw new Error('Erreur de chiffrement des données');
  }
}

export async function decryptData(encryptedBase64: string, password: string): Promise<string> {
  try {
    const combined = Uint8Array.from(atob(encryptedBase64), c => c.charCodeAt(0));
    const saltLen = combined[0];
    const salt = combined.slice(1, 1 + saltLen);
    const iv = combined.slice(1 + saltLen, 1 + saltLen + 12);
    const data = combined.slice(1 + saltLen + 12);
    const key = await deriveKey(password, salt);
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
