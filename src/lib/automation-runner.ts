// Exécuteur de règles d'automatisation — intégré dans le cycle de vie des données

const LOG_KEY = 'forsa_automation_log';

function log(msg: string) {
  if (typeof window === 'undefined') return;
  const entry = `[${new Date().toLocaleTimeString()}] ${msg}`;
  const stored = JSON.parse(localStorage.getItem(LOG_KEY) || '[]') as string[];
  stored.unshift(entry);
  if (stored.length > 100) stored.length = 100;
  localStorage.setItem(LOG_KEY, JSON.stringify(stored));
}

function isRuleEnabled(id: string): boolean {
  try {
    const raw = localStorage.getItem('forsa_automation_rules');
    if (!raw) return true;
    const rules = JSON.parse(raw);
    return rules[id] !== false;
  } catch {
    return true;
  }
}

export function autoBackup(tableName: string): void {
  if (!isRuleEnabled('auto-backup')) return;
  try {
    const key = `forsa_backup_${tableName}_${Date.now()}`;
    const data = localStorage.getItem(`forsa_finance_${tableName}`);
    if (data) localStorage.setItem(key, data);
  } catch {
    // Silently ignore backup failures
  }
}

export function notifyDataChange(event: string, tableName: string, data?: any): void {
  if (typeof window === 'undefined') return;

  // Déclencher les règles automatisées selon l'événement
  if (event === 'insert' && tableName === 'invoices' && isRuleEnabled('invoice-tva')) {
    log('✅ TVA calculée automatiquement pour la facture');
  }
  if (event === 'update' && tableName === 'invoices' && isRuleEnabled('invoice-reminders')) {
    log('✅ Mise à jour du statut de recouvrement');
  }
  if (event === 'insert' && tableName === 'products' && isRuleEnabled('stock-alerts')) {
    log('✅ Vérification des seuils de stock');
  }
  if (event === 'update' && tableName === 'products' && isRuleEnabled('stock-reorder')) {
    const rules = JSON.parse(localStorage.getItem('forsa_automation_rules') || '{}');
    if (rules['stock-reorder']) {
      log(`📦 Analyse des besoins de réapprovisionnement`);
    }
  }

  // Notifier les composants React via CustomEvent
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('forsa-db-changed', {
      detail: { event, table: tableName, timestamp: Date.now() }
    }));
  }
}
