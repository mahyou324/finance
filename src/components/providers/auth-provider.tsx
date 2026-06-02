'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { User, Company } from '@/types';
import {
  getStoredSession,
  setStoredSession,
  clearStoredSession,
  getStoredUserById,
  getStoredUsersCount,
  verifyPassword,
  createSessionToken,
  getStoredUserByEmail,
} from '@/lib/auth';
import { installAuditHooks, logAudit } from '@/lib/audit-trail';
import { apiClient, loadTokens, clearTokens, saveTokens } from '@/lib/api-client';

interface AuthContextType {
  user: User | null;
  company: Company | null;
  loading: boolean;
  isAuthenticated: boolean;
  isFirstRun: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null; requires2fa?: boolean; userId?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

function loadCompany(companyId: string): Company | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('forsa_finance_companies');
    const companies: any[] = raw ? JSON.parse(raw) : [];
    const c = companies.find(c => c.id === companyId);
    if (!c) return null;
    return {
      id: c.id, name: c.name, address: c.address, phone: c.phone, email: c.email,
      nif: c.nif || '', rc: c.rc || '', logo_url: c.logo_url || undefined,
      website: c.website || undefined, industry: c.industry || undefined,
      employee_count: c.employee_count || undefined,
      settings: c.settings || { currency: 'DZD', timezone: 'Africa/Algiers', date_format: 'DD/MM/YYYY', language: 'fr', fiscal_year_start: '01-01', tax_settings: { tva_rates: { standard: 19, reduced: 9 }, irg_settings: { threshold: 30000, brackets: [{ min: 0, max: 30000, rate: 0 }, { min: 30001, max: 120000, rate: 23 }, { min: 120001, max: Infinity, rate: 35 }] } }, payroll_settings: { cnas_rates: { employee: 9, employer: 25 }, cacobatph_rate: 1.5, minimum_wage: 20000, working_hours_per_month: 173.33 } },
      created_at: c.created_at, updated_at: c.updated_at,
    } as Company;
  } catch {
    return null;
  }
}

function formatUser(stored: any): User {
  return {
    id: stored.id, email: stored.email,
    first_name: stored.first_name, last_name: stored.last_name,
    avatar_url: stored.avatar_url || undefined, role: stored.role,
    permissions: stored.permissions, company_id: stored.company_id,
    is_active: stored.is_active ?? true,
    last_login: stored.last_login || new Date().toISOString(),
    phone: stored.phone || undefined, address: stored.address || undefined,
    created_at: stored.created_at, updated_at: stored.updated_at,
  };
}

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFirstRun, setIsFirstRun] = useState(false);

  const restoreSession = useCallback(async (): Promise<boolean> => {
    // Try JWT backend session first
    const tokens = loadTokens();
    if (tokens.access) {
      try {
        const me = await apiClient.me();
        if (me) {
          setUser(formatUser(me.user));
          if (me.company) setCompany(me.company);
          logAudit('login', 'users', me.user.id, {}, me.user.id, `${me.user.full_name || me.user.email}`);
          return true;
        }
      } catch { /* fall through */ }
    }

    // Fallback: localStorage session
    const session = await getStoredSession();
    if (session) {
      const stored = getStoredUserById(session.userId);
      if (stored && stored.is_active !== false) {
        setUser(formatUser(stored));
        const c = loadCompany(stored.company_id);
        if (c) setCompany(c);
        return true;
      }
      await clearStoredSession();
    }
    return false;
  }, []);

  useEffect(() => {
    installAuditHooks();
    const init = async () => {
      try {
        const restored = await restoreSession();
        if (!restored && getStoredUsersCount() === 0) {
          setIsFirstRun(true);
        }
      } catch (err) {
        console.error('AuthProvider init error:', err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [restoreSession]);

  const signIn = useCallback(async (email: string, password: string): Promise<{ error: string | null; requires2fa?: boolean; userId?: string }> => {
    try {
      // Try JWT backend login first
      const backendResult = await apiClient.login(email, password);
      if (backendResult.success) {
        if (backendResult.data?.requires2fa) {
          return { error: null, requires2fa: true, userId: backendResult.data.userId };
        }
        // JWT login succeeded
        setUser(backendResult.data);
        return { error: null };
      }

      // Fallback: localStorage auth
      const stored = getStoredUserByEmail(email);
      if (!stored || !stored.password) {
        return { error: 'Identifiants invalides' };
      }
      const valid = await verifyPassword(password, stored.password);
      if (!valid) return { error: 'Identifiants invalides' };
      if (stored.is_active === false) return { error: 'Compte désactivé' };

      const token = await createSessionToken(stored.id);
      await setStoredSession(stored.id, token);
      setUser(formatUser(stored));
      const c = loadCompany(stored.company_id);
      if (c) setCompany(c);
      return { error: null };
    } catch (err) {
      console.error('signIn error:', err);
      return { error: 'Erreur de connexion' };
    }
  }, []);

  const signOut = useCallback(async () => {
    if (user) logAudit('logout', 'users', user.id, {}, user.id, `${user.first_name} ${user.last_name}`);
    try { await apiClient.logout(); } catch { /* ignore */ }
    clearTokens();
    await clearStoredSession();
    setUser(null);
    setCompany(null);
  }, [user]);

  const value: AuthContextType = {
    user,
    company,
    loading,
    isAuthenticated: user !== null,
    isFirstRun,
    signIn,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
