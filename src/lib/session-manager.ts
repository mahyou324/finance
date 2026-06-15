import { SECURITY_CONFIG } from './config';
import { logger } from './logger';

export interface SessionInfo {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  device: string;
  browser: string;
  os: string;
  ip: string;
  createdAt: string;
  lastActivity: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSpecialChars: boolean;
  maxAgeDays: number;
  historySize: number;
  lockoutThreshold: number;
  lockoutDurationMinutes: number;
  minAgeHours: number;
}

export interface LoginAttempt {
  email: string;
  timestamp: string;
  success: boolean;
  ip: string;
}

const DEFAULT_PASSWORD_POLICY: PasswordPolicy = {
  minLength: 12,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true,
  maxAgeDays: 90,
  historySize: 5,
  lockoutThreshold: 5,
  lockoutDurationMinutes: 30,
  minAgeHours: 24,
};

export function getPasswordPolicy(): PasswordPolicy {
  const raw = localStorage.getItem('forsa_finance_password_policy');
  if (raw) {
    try { return { ...DEFAULT_PASSWORD_POLICY, ...JSON.parse(raw) }; }
    catch { return DEFAULT_PASSWORD_POLICY; }
  }
  return DEFAULT_PASSWORD_POLICY;
}

export function savePasswordPolicy(policy: Partial<PasswordPolicy>): boolean {
  try {
    const current = getPasswordPolicy();
    const updated = { ...current, ...policy };
    localStorage.setItem('forsa_finance_password_policy', JSON.stringify(updated));
    logger.info('Password policy updated');
    return true;
  } catch (error) {
    logger.error('Save policy error', { error });
    return false;
  }
}

export function validatePassword(password: string): { valid: boolean; errors: string[] } {
  const policy = getPasswordPolicy();
  const errors: string[] = [];

  if (password.length < policy.minLength) {
    errors.push(`Minimum ${policy.minLength} caractères`);
  }
  if (policy.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Au moins une majuscule');
  }
  if (policy.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Au moins une minuscule');
  }
  if (policy.requireNumbers && !/\d/.test(password)) {
    errors.push('Au moins un chiffre');
  }
  if (policy.requireSpecialChars && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Au moins un caractère spécial');
  }

  return { valid: errors.length === 0, errors };
}

export function getActiveSessions(): SessionInfo[] {
  const raw = localStorage.getItem('forsa_finance_sessions');
  if (!raw) return [];
  try {
    const all: SessionInfo[] = JSON.parse(raw);
    const now = new Date();
    const currentDevice = navigator.userAgent || '';
    return all
      .filter(s => new Date(s.expiresAt) > now)
      .map(s => ({
        ...s,
        isCurrent: s.device === currentDevice,
      }));
  } catch { return []; }
}

export function registerSession(userId: string, userEmail: string, userName: string): SessionInfo {
  const sessions = getActiveSessions();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SECURITY_CONFIG.sessionTimeout);

  const session: SessionInfo = {
    id: `sess-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    userId,
    userEmail,
    userName,
    device: navigator.userAgent || 'Unknown',
    browser: getBrowserInfo(),
    os: getOSInfo(),
    ip: '',
    createdAt: now.toISOString(),
    lastActivity: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    isCurrent: true,
  };

  sessions.push(session);
  localStorage.setItem('forsa_finance_sessions', JSON.stringify(sessions));
  return session;
}

export function terminateSession(sessionId: string): boolean {
  try {
    const sessions = getActiveSessions();
    const filtered = sessions.filter(s => s.id !== sessionId);
    localStorage.setItem('forsa_finance_sessions', JSON.stringify(filtered));
    logger.info(`Session terminated: ${sessionId}`);
    return true;
  } catch (error) {
    logger.error('Terminate session error', { error });
    return false;
  }
}

export function terminateAllOtherSessions(currentSessionId: string): boolean {
  try {
    const sessions = getActiveSessions();
    const filtered = sessions.filter(s => s.id === currentSessionId);
    localStorage.setItem('forsa_finance_sessions', JSON.stringify(filtered));
    logger.info(`All other sessions terminated (keeping: ${currentSessionId})`);
    return true;
  } catch (error) {
    logger.error('Terminate all sessions error', { error });
    return false;
  }
}

export function recordLoginAttempt(email: string, success: boolean): void {
  const raw = localStorage.getItem('forsa_finance_login_attempts');
  const attempts: LoginAttempt[] = raw ? JSON.parse(raw) : [];
  attempts.push({
    email,
    timestamp: new Date().toISOString(),
    success,
    ip: '',
  });
  const recent = attempts.filter(a => {
    const d = new Date(a.timestamp);
    const limite = new Date();
    limite.setHours(limite.getHours() - 1);
    return d > limite;
  });
  localStorage.setItem('forsa_finance_login_attempts', JSON.stringify(recent.slice(-100)));
}

export function isAccountLocked(email: string): { locked: boolean; remainingMinutes: number } {
  const policy = getPasswordPolicy();
  const raw = localStorage.getItem('forsa_finance_login_attempts');
  if (!raw) return { locked: false, remainingMinutes: 0 };

  const attempts: LoginAttempt[] = JSON.parse(raw);
  const recentFailed = attempts.filter(a => {
    if (a.email !== email || a.success) return false;
    const d = new Date(a.timestamp);
    const limite = new Date();
    limite.setMinutes(limite.getMinutes() - policy.lockoutDurationMinutes);
    return d > limite;
  });

  if (recentFailed.length >= policy.lockoutThreshold) {
    const latest = new Date(recentFailed[recentFailed.length - 1].timestamp);
    const elapsed = (new Date().getTime() - latest.getTime()) / (1000 * 60);
    const remaining = Math.max(0, policy.lockoutDurationMinutes - elapsed);
    return { locked: true, remainingMinutes: Math.ceil(remaining) };
  }

  return { locked: false, remainingMinutes: 0 };
}

export function getSecurityDashboard() {
  const sessions = getActiveSessions();
  const policy = getPasswordPolicy();
  const rawAttempts = localStorage.getItem('forsa_finance_login_attempts');
  const attempts: LoginAttempt[] = rawAttempts ? JSON.parse(rawAttempts) : [];
  const recentAttempts = attempts.filter(a => {
    const d = new Date(a.timestamp);
    const limite = new Date();
    limite.setHours(limite.getHours() - 24);
    return d > limite;
  });

  return {
    sessionsActives: sessions.length,
    sessionsExpirees: sessions.filter(s => new Date(s.expiresAt) <= new Date()).length,
    tentativesReussies: recentAttempts.filter(a => a.success).length,
    tentativesEchouees: recentAttempts.filter(a => !a.success).length,
    comptesBloques: 0,
    politiqueMdp: policy,
    verrouillageActif: policy.lockoutThreshold > 0,
  };
}

function getBrowserInfo(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Chrome')) return 'Chrome';
  if (ua.includes('Firefox')) return 'Firefox';
  if (ua.includes('Safari')) return 'Safari';
  if (ua.includes('Edge')) return 'Edge';
  return 'Unknown';
}

function getOSInfo(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Windows')) return 'Windows';
  if (ua.includes('Mac')) return 'macOS';
  if (ua.includes('Linux')) return 'Linux';
  if (ua.includes('Android')) return 'Android';
  if (ua.includes('iOS')) return 'iOS';
  return 'Unknown';
}
