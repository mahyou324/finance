import { logger } from './logger';

const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || '';

interface SentryEvent {
  message?: string;
  level?: 'error' | 'warning' | 'info';
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

let sentryInitialized = false;
let SentryModule: typeof import('@sentry/react') | null = null;

export async function initSentry(): Promise<void> {
  if (sentryInitialized || typeof window === 'undefined') return;
  if (!SENTRY_DSN) {
    logger.info('[Sentry] DSN non configuré — monitoring désactivé');
    return;
  }
  try {
    SentryModule = await import('@sentry/react');
    SentryModule.init({
      dsn: SENTRY_DSN,
      environment: process.env.NODE_ENV || 'production',
      tracesSampleRate: 0.1,
      integrations: [SentryModule.browserTracingIntegration()],
      beforeSend(event) {
        if (event.exception?.values?.[0]?.type === 'ChunkLoadError') return null;
        return event;
      },
    });
    sentryInitialized = true;
    logger.info('[Sentry] Monitoring initialisé');
  } catch (e) {
    logger.warn('[Sentry] Échec initialisation', { error: String(e) });
  }
}

export function captureError(error: Error, context?: Record<string, unknown>): void {
  if (!sentryInitialized || !SentryModule) return;
  try {
    SentryModule.captureException(error, { extra: context });
  } catch {
    logger.warn('[Sentry] Échec capture erreur');
  }
}

export function captureMessage(event: SentryEvent): void {
  if (!sentryInitialized || !SentryModule) return;
  try {
    SentryModule.captureMessage(event.message || '', {
      level: event.level || 'error',
      tags: event.tags,
      extra: event.extra,
    });
  } catch {
    logger.warn('[Sentry] Échec capture message');
  }
}

export function setSentryUser(userId: string, email?: string): void {
  if (!sentryInitialized || !SentryModule) return;
  try {
    SentryModule.setUser({ id: userId, email });
  } catch {
    /* ignore */
  }
}

export function clearSentryUser(): void {
  if (!sentryInitialized || !SentryModule) return;
  try {
    SentryModule.setUser(null);
  } catch {
    /* ignore */
  }
}
