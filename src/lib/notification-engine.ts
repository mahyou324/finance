import { logger } from './logger';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  category: 'paie' | 'facture' | 'stock' | 'securite' | 'systeme' | 'echeance';
  read: boolean;
  createdAt: number;
  actionUrl?: string;
  expiresAt?: number;
}

export interface NotificationPreferences {
  sound: boolean;
  desktop: boolean;
  badge: boolean;
  push: boolean;
  categories: Record<string, boolean>;
}

const NOTIF_KEY = 'forsa_notifications';
const PREFS_KEY = 'forsa_notification_prefs';
// Les push notifications nécessitent une clé VAPID valide générée via le backend
// Laisser à false par défaut pour éviter des erreurs silencieuses
const PUSH_ENABLED = false;

const defaultPrefs: NotificationPreferences = {
  sound: true,
  desktop: true,
  badge: true,
  push: false,
  categories: {
    paie: true,
    facture: true,
    stock: true,
    securite: true,
    systeme: true,
    echeance: true,
  },
};

async function notifyViaServiceWorker(title: string, body: string, url?: string): Promise<void> {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'SHOW_NOTIFICATION',
      title,
      body,
      url: url || '/',
    });
  }
}

export const notificationEngine = {
  getPreferences(): NotificationPreferences {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      return raw ? { ...defaultPrefs, ...JSON.parse(raw) } : { ...defaultPrefs };
    } catch { return { ...defaultPrefs }; }
  },

  savePreferences(prefs: NotificationPreferences): void {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    logger.info('[NOTIF] Préférences sauvegardées');
    window.dispatchEvent(new CustomEvent('forsa-notification-prefs-changed'));
  },

  getAll(): AppNotification[] {
    try {
      const raw = localStorage.getItem(NOTIF_KEY);
      if (!raw) return [];
      const all: AppNotification[] = JSON.parse(raw);
      return all.filter(n => !n.expiresAt || n.expiresAt > Date.now());
    } catch { return []; }
  },

  getUnread(): AppNotification[] {
    return this.getAll().filter(n => !n.read);
  },

  unreadCount(): number {
    return this.getUnread().length;
  },

  add(notif: Omit<AppNotification, 'id' | 'createdAt' | 'read'>): AppNotification | null {
    const prefs = this.getPreferences();
    if (!prefs.categories[notif.category]) return null;

    const n: AppNotification = {
      ...notif,
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      createdAt: Date.now(),
      read: false,
    };

    const all = this.getAll();
    all.unshift(n);
    if (all.length > 100) all.length = 100;
    localStorage.setItem(NOTIF_KEY, JSON.stringify(all));

    // Route via Service Worker if available (works even when app is backgrounded)
    if (prefs.desktop && typeof window !== 'undefined') {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        notifyViaServiceWorker(notif.title, notif.message, notif.actionUrl);
      } else if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification(notif.title, { body: notif.message }); } catch { logger.warn('[NOTIF] Notification desktop refusée'); }
      }
    }

    window.dispatchEvent(new CustomEvent('forsa-notification', { detail: n }));
    logger.info('[NOTIF] Notification créée', { type: n.type, category: n.category });
    return n;
  },

  markRead(id: string): void {
    const all = this.getAll();
    const n = all.find(not => not.id === id);
    if (n) { n.read = true; localStorage.setItem(NOTIF_KEY, JSON.stringify(all)); }
  },

  markAllRead(): void {
    const all = this.getAll();
    all.forEach(n => { n.read = true; });
    localStorage.setItem(NOTIF_KEY, JSON.stringify(all));
  },

  remove(id: string): void {
    const all = this.getAll().filter(n => n.id !== id);
    localStorage.setItem(NOTIF_KEY, JSON.stringify(all));
  },

  clearAll(): void {
    localStorage.removeItem(NOTIF_KEY);
  },

  requestPermission(): void {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  },

  addEcheanceReminder(title: string, message: string, dueDate: Date): void {
    this.add({
      title,
      message: `${message} — Échéance : ${dueDate.toLocaleDateString('fr-FR')}`,
      type: 'warning',
      category: 'echeance',
      expiresAt: dueDate.getTime() + 86400000,
    });
  },

  // Push subscription management
  // Note: nécessite une clé VAPID valide générée côté backend
  async subscribeToPush(): Promise<boolean> {
    if (!PUSH_ENABLED) {
      logger.warn('[NOTIF] Push notifications désactivées — configurer VAPID keys dans le backend');
      return false;
    }
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(''),
      });
      const prefs = this.getPreferences();
      prefs.push = true;
      this.savePreferences(prefs);
      logger.info('[NOTIF] Push souscrit', { endpoint: subscription.endpoint });
      return true;
    } catch (e) {
      logger.warn('[NOTIF] Push subscription échouée');
      return false;
    }
  },

  async unsubscribeFromPush(): Promise<boolean> {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
        const prefs = this.getPreferences();
        prefs.push = false;
        this.savePreferences(prefs);
        logger.info('[NOTIF] Push désabonné');
        return true;
      }
      return false;
    } catch (e) {
      logger.warn('[NOTIF] Push désabonnement échoué');
      return false;
    }
  },

  async getPushSubscription(): Promise<PushSubscription | null> {
    try {
      const registration = await navigator.serviceWorker.ready;
      return registration.pushManager.getSubscription();
    } catch { return null; }
  },
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}
