import { describe, it, expect, beforeEach } from 'vitest';

const store: Record<string, string> = {};
const localStorageMock = {
  getItem: (key: string) => store[key] || null,
  setItem: (key: string, value: string) => { store[key] = value; },
  removeItem: (key: string) => { delete store[key]; },
  clear: () => { Object.keys(store).forEach(k => delete store[k]); },
  get length() { return Object.keys(store).length; },
  key: (i: number) => Object.keys(store)[i] || null,
};
Object.defineProperty(global, 'localStorage', { value: localStorageMock });

// Mock navigator
Object.defineProperty(global, 'navigator', {
  value: { userAgent: 'Mozilla/5.0 Test Browser', language: 'fr-FR' },
  writable: true,
});

describe('Session Manager', () => {
  beforeEach(() => { localStorage.clear(); });

  it('should have default password policy', async () => {
    const { getPasswordPolicy } = await import('../session-manager');
    const policy = getPasswordPolicy();
    expect(policy.minLength).toBe(12);
    expect(policy.maxAgeDays).toBe(90);
    expect(policy.lockoutThreshold).toBe(5);
  });

  it('should save and load custom password policy', async () => {
    const { getPasswordPolicy, savePasswordPolicy } = await import('../session-manager');
    savePasswordPolicy({ minLength: 16, maxAgeDays: 60 });
    const policy = getPasswordPolicy();
    expect(policy.minLength).toBe(16);
    expect(policy.maxAgeDays).toBe(60);
  });

  it('should validate password correctly', async () => {
    const { validatePassword } = await import('../session-manager');
    const weak = validatePassword('simple');
    expect(weak.valid).toBe(false);
    expect(weak.errors.length).toBeGreaterThan(0);

    const strong = validatePassword('Str0ng!Pass#2025');
    expect(strong.valid).toBe(true);
  });

  it('should validate password length', async () => {
    const { validatePassword, savePasswordPolicy } = await import('../session-manager');
    savePasswordPolicy({ minLength: 8 });
    const result = validatePassword('Sh0rt!');
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('8'))).toBe(true);
  });

  it('should register and list sessions', async () => {
    const { registerSession, getActiveSessions } = await import('../session-manager');
    registerSession('user-1', 'test@test.com', 'Test User');
    const sessions = getActiveSessions();
    expect(sessions.length).toBe(1);
    expect(sessions[0].userEmail).toBe('test@test.com');
  });

  it('should terminate session', async () => {
    const { registerSession, getActiveSessions, terminateSession } = await import('../session-manager');
    const session = registerSession('user-1', 'test@test.com', 'Test User');
    expect(getActiveSessions().length).toBe(1);
    terminateSession(session.id);
    expect(getActiveSessions().length).toBe(0);
  });

  it('should track login attempts and lock account', async () => {
    const { recordLoginAttempt, isAccountLocked } = await import('../session-manager');
    for (let i = 0; i < 5; i++) {
      recordLoginAttempt('test@test.com', false);
    }
    const lock = isAccountLocked('test@test.com');
    expect(lock.locked).toBe(true);
    expect(lock.remainingMinutes).toBeGreaterThan(0);
  });

  it('should not lock on successful login', async () => {
    const { recordLoginAttempt, isAccountLocked } = await import('../session-manager');
    for (let i = 0; i < 5; i++) {
      recordLoginAttempt('test@test.com', true);
    }
    const lock = isAccountLocked('test@test.com');
    expect(lock.locked).toBe(false);
  });
});
