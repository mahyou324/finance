import { validatePassword, getPasswordPolicy, recordLoginAttempt, isAccountLocked } from './session-manager';
import { logger } from './logger';

const STORAGE_KEY = 'forsa_finance_password_history';

interface PasswordRecord {
  userId: string;
  hash: string;
  salt: string;
  changedAt: string;
}

interface PasswordHistory {
  userId: string;
  entries: Array<{ hash: string; salt: string; changedAt: string }>;
}

async function pbkdf2Derive(password: string, salt: Uint8Array, iterations: number = 600000): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-512' },
    keyMaterial,
    256
  ));
}

export async function hashPasswordEnhanced(password: string): Promise<{ hash: string; salt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const hash = await pbkdf2Derive(password, salt, 600000);
  return {
    hash: btoa(String.fromCharCode(...hash)),
    salt: btoa(String.fromCharCode(...salt)),
  };
}

export async function verifyPasswordEnhanced(password: string, storedHash: string, storedSalt: string): Promise<boolean> {
  try {
    const saltBytes = Uint8Array.from(atob(storedSalt), c => c.charCodeAt(0));
    const hash = await pbkdf2Derive(password, saltBytes, 600000);
    const hashB64 = btoa(String.fromCharCode(...hash));
    return hashB64 === storedHash;
  } catch {
    return false;
  }
}

export function getPasswordHistory(userId: string): PasswordHistory {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { userId, entries: [] };
  try {
    const all: PasswordHistory[] = JSON.parse(raw);
    return all.find(p => p.userId === userId) || { userId, entries: [] };
  } catch {
    return { userId, entries: [] };
  }
}

export function savePasswordHistory(userId: string, hash: string, salt: string): void {
  const raw = localStorage.getItem(STORAGE_KEY);
  let all: PasswordHistory[] = raw ? JSON.parse(raw) : [];
  const existing = all.find(p => p.userId === userId);
  const entry = { hash, salt, changedAt: new Date().toISOString() };

  if (existing) {
    existing.entries.unshift(entry);
    const policy = getPasswordPolicy();
    if (existing.entries.length > policy.historySize) {
      existing.entries = existing.entries.slice(0, policy.historySize);
    }
  } else {
    all.push({ userId, entries: [entry] });
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export async function isPasswordReused(userId: string, newPassword: string): Promise<boolean> {
  const history = getPasswordHistory(userId);
  for (const entry of history.entries) {
    const match = await verifyPasswordEnhanced(newPassword, entry.hash, entry.salt);
    if (match) return true;
  }
  return false;
}

export function checkPasswordAge(userId: string): { expired: boolean; daysRemaining: number } {
  const policy = getPasswordPolicy();
  const history = getPasswordHistory(userId);
  if (history.entries.length === 0) return { expired: false, daysRemaining: policy.maxAgeDays };

  const lastChange = new Date(history.entries[0].changedAt);
  const daysElapsed = Math.floor((new Date().getTime() - lastChange.getTime()) / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.max(0, policy.maxAgeDays - daysElapsed);

  return { expired: daysElapsed >= policy.maxAgeDays, daysRemaining };
}

export async function validateAndHashPassword(password: string, userId: string): Promise<{
  valid: boolean; errors: string[]; hash?: string; salt?: string
}> {
  const validation = validatePassword(password);
  if (!validation.valid) return { valid: false, errors: validation.errors };

  const reused = await isPasswordReused(userId, password);
  if (reused) {
    return { valid: false, errors: ['Ce mot de passe a déjà été utilisé récemment'] };
  }

  const { hash, salt } = await hashPasswordEnhanced(password);
  return { valid: true, errors: [], hash, salt };
}

export async function authenticateUser(
  email: string, password: string, storedHash: string, storedSalt: string, userId: string
): Promise<{ success: boolean; error?: string }> {
  const lockCheck = isAccountLocked(email);
  if (lockCheck.locked) {
    logger.warn(`Compte verrouillé: ${email}`);
    return {
      success: false,
      error: `Compte verrouillé pour ${lockCheck.remainingMinutes} minutes (trop de tentatives)`,
    };
  }

  const match = await verifyPasswordEnhanced(password, storedHash, storedSalt);
  recordLoginAttempt(email, match);

  if (!match) {
    logger.warn(`Échec de connexion: ${email}`);
    return { success: false, error: 'Email ou mot de passe incorrect' };
  }

  const ageCheck = checkPasswordAge(userId);
  if (ageCheck.expired) {
    return { success: true, error: 'Votre mot de passe a expiré. Veuillez le changer.' };
  }

  return { success: true };
}
