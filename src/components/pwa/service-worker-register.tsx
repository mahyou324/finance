'use client';

import { useEffect } from 'react';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then((reg) => {
          console.log('[PWA] Service Worker enregistré', reg.scope);
        }).catch((err) => {
          console.warn('[PWA] Échec enregistrement SW', err);
        });
      });
    }
  }, []);

  return null;
}
