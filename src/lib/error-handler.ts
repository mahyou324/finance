import { logger } from '@/lib/logger';
import { captureError } from './sentry';

let _toastFn: ((opts: { title: string; description?: string; variant?: 'destructive' | 'default' }) => void) | null = null;

export function setToastFn(fn: typeof _toastFn) {
  _toastFn = fn;
}

interface HandleErrorOptions {
  context?: string;
  silent?: boolean;
  toast?: boolean;
}

export function handleError(error: unknown, opts?: HandleErrorOptions) {
  const message = error instanceof Error ? error.message : String(error ?? 'Erreur inconnue');
  const stack = error instanceof Error ? error.stack : undefined;

  logger.error(`[${opts?.context ?? 'app'}] ${message}`, { stack, ...(opts ? { context: opts.context } : {}) });
  if (error instanceof Error && !opts?.silent) captureError(error, { context: opts?.context });

  if (opts?.silent) return;

  if (_toastFn && opts?.toast !== false) {
    _toastFn({
      title: 'Erreur',
      description: message.length > 120 ? message.slice(0, 120) + '…' : message,
      variant: 'destructive',
    });
  }

  if (typeof window !== 'undefined' && !_toastFn) {
    console.error(message, error);
  }
}

export function useErrorHandler() {
  if (typeof window !== 'undefined') {
    (window as any).__handleError = handleError;
  }
  return handleError;
}

export function installGlobalErrorHandler() {
  if (typeof window === 'undefined') return;

  if ((window as any).__errorHandlerInstalled) return;
  (window as any).__errorHandlerInstalled = true;

  window.addEventListener('error', (event) => {
    handleError(event.error ?? event.message, { context: 'uncaught', silent: true });
  });

  window.addEventListener('unhandledrejection', (event) => {
    handleError(event.reason ?? 'Promise rejection', { context: 'unhandledrejection', silent: true });
  });
}
