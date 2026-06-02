// Système de logging asynchrone et non-bloquant — Forsa Finance
// Ring buffer localStorage — max 500 entrées — 4 niveaux

type LogLevel = 'error' | 'warn' | 'info' | 'debug';

interface LogEntry {
  ts: string;        // ISO timestamp
  level: LogLevel;
  msg: string;
  meta?: Record<string, unknown>;
}

const STORAGE_KEY = 'forsa_finance_logs';
const MAX_ENTRIES = 500;
const IS_DEV = process.env.NODE_ENV === 'development';

function writeLog(level: LogLevel, msg: string, meta?: Record<string, unknown>): void {
  // Async — non-bloquant
  queueMicrotask(() => {
    try {
      const entry: LogEntry = { ts: new Date().toISOString(), level, msg, ...(meta ? { meta } : {}) };

      // Console en développement
      if (IS_DEV) {
        const style = { error: 'color:red', warn: 'color:orange', info: 'color:cyan', debug: 'color:gray' }[level];
        console.log(`%c[${level.toUpperCase()}] ${msg}`, style, meta ?? '');
      }

      // Persistance localStorage (browser uniquement)
      if (typeof window === 'undefined') return;
      const raw = localStorage.getItem(STORAGE_KEY);
      const entries: LogEntry[] = raw ? JSON.parse(raw) : [];
      entries.push(entry);

      // Ring buffer — garder les MAX_ENTRIES dernières
      if (entries.length > MAX_ENTRIES) entries.splice(0, entries.length - MAX_ENTRIES);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Silently fail — le logger ne doit jamais crasher l'app
    }
  });
}

export const logger = {
  error: (msg: string, meta?: Record<string, unknown>) => writeLog('error', msg, meta),
  warn:  (msg: string, meta?: Record<string, unknown>) => writeLog('warn',  msg, meta),
  info:  (msg: string, meta?: Record<string, unknown>) => writeLog('info',  msg, meta),
  debug: (msg: string, meta?: Record<string, unknown>) => writeLog('debug', msg, meta),

  /** Lire les N derniers logs (pour un panneau debug) */
  getLogs(n = 100): LogEntry[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const entries: LogEntry[] = raw ? JSON.parse(raw) : [];
      return entries.slice(-n);
    } catch { return []; }
  },

  /** Vider les logs */
  clearLogs(): void {
    if (typeof window !== 'undefined') localStorage.removeItem(STORAGE_KEY);
  },
};
