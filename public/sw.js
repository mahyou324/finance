const CACHE = 'forsa-finance-v2';
const STATIC_ASSETS = [
  '/',
  '/dashboard',
  '/auth/login',
  '/auth/register',
  '/offline',
  '/facturation',
  '/clients',
  '/fournisseurs',
  '/stock',
  '/ressources-humaines',
  '/paie',
  '/comptabilite',
  '/fiscalite',
  '/tresorerie',
  '/analyse',
  '/analyse/bi',
  '/projets',
  '/crm',
  '/workflow',
  '/ged',
  '/anti-fraude',
  '/api-management',
  '/automatisation',
  '/parametres',
  '/profile',
  '/ai-status',
  '/mises-a-jour',
  '/portal',
  '/budget',
  '/pos',
  '/import-export',
  '/email',
  '/achats',
  '/calendrier',
  '/conges',
  '/devis',
  '/messagerie',
  '/notes-de-frais',
  '/production',
  '/securite',
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).catch((err) => {
      console.warn('Precache partial failure (expected for SSG pages):', err);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Always network for API-like requests (though we don't have APIs)
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(request).catch(() => caches.match('/offline')));
    return;
  }

  // Network-first for HTML pages, with offline fallback
  if (request.headers.get('Accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/offline')))
    );
    return;
  }

  // Cache-first for static assets (JS, CSS, images, fonts)
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => {
          if (url.pathname.startsWith('/_next/static/')) return new Response('', { status: 200 });
          return caches.match('/offline');
        });
    })
  );
});

// Push event — reçoit les notifications推送 du serveur
self.addEventListener('push', (event) => {
  let data = { title: 'Forsa Finance', body: 'Nouvelle notification', tag: 'default' };
  try {
    if (event.data) data = { ...data, ...JSON.parse(event.data.text()) };
  } catch { if (event.data) data.body = event.data.text(); }

  const options = {
    body: data.body,
    icon: '/icon-192.svg',
    badge: '/icon-192.svg',
    tag: data.tag || 'forsa-' + Date.now(),
    vibrate: [200, 100, 200],
    requireInteraction: true,
    data: { url: data.url || '/' },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// Notification click — navigue vers l'URL
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const existing = windowClients.find((c) => c.url === urlToOpen && 'focus' in c);
      if (existing) return existing.focus();
      return clients.openWindow(urlToOpen);
    })
  );
});

// Background sync — synchronise les données quand la connexion revient
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-forsa-data') {
    event.waitUntil(
      clients.matchAll({ includeUncontrolled: true }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'SYNC_DATA' });
        });
      })
    );
  }
});

// Message handler — reçoit des messages du client (ex: afficher une notification locale via SW)
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SHOW_NOTIFICATION') {
    const { title, body, url } = event.data;
    self.registration.showNotification(title || 'Forsa Finance', {
      body: body || '',
      icon: '/icon-192.svg',
      badge: '/icon-192.svg',
      data: { url: url || '/' },
    });
  }
});
