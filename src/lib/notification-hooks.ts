import { notificationEngine } from './notification-engine';
import { localDatabase } from './database';

let installed = false;

export function installNotificationHooks(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener('forsa-db-changed', ((e: CustomEvent) => {
    const { event, table } = e.detail;

    if (event === 'insert' && table === 'invoices') {
      const invoices = localDatabase.getTable('invoices') as any[];
      const last = invoices[invoices.length - 1];
      if (last) {
        notificationEngine.add({
          title: 'Nouvelle facture',
          message: `Facture ${last.number || 'N°'} — ${last.clientName || 'Client'} : ${last.totalTTC || 0} DZD`,
          type: 'info',
          category: 'facture',
        });
      }
    }

    if (table === 'products') {
      const products = localDatabase.getTable('products') as any[];
      const lowStock = products.filter((p: any) => (p.quantity || 0) < 10);
      lowStock.forEach((p: any) => {
        notificationEngine.add({
          title: 'Stock bas',
          message: `${p.name || 'Produit'} — Stock : ${p.quantity || 0} unités`,
          type: 'warning',
          category: 'stock',
        });
      });
    }
  }) as EventListener);

  const checkEcheances = () => {
    const invoices = localDatabase.getTable('invoices') as any[];
    const now = Date.now();
    invoices.forEach((inv: any) => {
      const status = inv.status || '';
      const isPending = status === 'En attente' || status === 'due' || status === 'impayée';
      if (isPending && inv.dueDate) {
        const due = new Date(inv.dueDate).getTime();
        const diff = due - now;
        if (diff > 0 && diff < 86400000 * 3) {
          notificationEngine.addEcheanceReminder(
            'Échéance facture',
            `La facture ${inv.number || 'N°'} de ${inv.clientName || 'Client'} arrive à échéance le ${inv.dueDate}`,
            new Date(inv.dueDate)
          );
        }
      }
    });
  };

  checkEcheances();
  setInterval(checkEcheances, 3600000);

  notificationEngine.requestPermission();

  // Register background sync if available (SyncManager is experimental)
  if ('serviceWorker' in navigator && (navigator as any).serviceWorker) {
    navigator.serviceWorker.ready.then((registration) => {
      const reg = registration as any;
      if (typeof reg.sync?.register === 'function') {
        reg.sync.register('sync-forsa-data').catch(() => {});
      }
    });
  }

  // Listen for SW messages (background sync response)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_DATA') {
        window.dispatchEvent(new CustomEvent('forsa-db-changed', { detail: { event: 'sync', table: '*' } }));
      }
    });
  }
}
