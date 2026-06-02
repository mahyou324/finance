// Anti-fraude — Règles de détection d'anomalies et comportements suspects
import { localDatabase } from './database';
import { logger } from './logger';
import { logAudit } from './audit-trail';

export interface FraudRule {
  id: string;
  name: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'duplicate' | 'amount' | 'frequency' | 'pattern' | 'access' | 'compliance';
  enabled: boolean;
  check: () => FraudAlert[];
}

export interface FraudAlert {
  ruleId: string;
  ruleName: string;
  severity: string;
  category: string;
  message: string;
  details: any;
  score: number;
  timestamp: string;
  acknowledged: boolean;
}

const ALERTS_KEY = 'forsa_fraud_alerts';

function genId(): string { return `fraud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

export function getFraudAlerts(): FraudAlert[] {
  try { return JSON.parse(localStorage.getItem(ALERTS_KEY) || '[]'); } catch { return []; }
}

export function acknowledgeAlert(id: string): void {
  const alerts = getFraudAlerts();
  const a = alerts.find(x => x.timestamp === id);
  if (a) { a.acknowledged = true; localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts)); }
}

export function clearAlerts(): void { localStorage.removeItem(ALERTS_KEY); }

export const FRAUD_RULES: FraudRule[] = [
  {
    id: 'F001', name: 'Facture en double', description: 'Détecte les factures ayant le même montant et le même client',
    severity: 'high', category: 'duplicate', enabled: true,
    check: () => {
      const invoices = localDatabase.getTable('invoices') as any[];
      const alerts: FraudAlert[] = [];
      const seen = new Map<string, string[]>();
      for (const inv of invoices) {
        const key = `${inv.client_id || inv.client_name}-${inv.total_ttc || inv.totalTTC}`;
        if (seen.has(key)) seen.get(key)!.push(inv.id || inv.reference);
        else seen.set(key, [inv.id || inv.reference]);
      }
      for (const [key, ids] of seen) if (ids.length > 1) alerts.push({ ruleId: 'F001', ruleName: 'Facture en double', severity: 'high', category: 'duplicate', message: `${ids.length} factures identiques pour ${key}`, details: { key, ids }, score: 85, timestamp: new Date().toISOString(), acknowledged: false });
      return alerts;
    },
  },
  {
    id: 'F002', name: 'Montant anormal', description: 'Détecte les transactions > 1M DA',
    severity: 'medium', category: 'amount', enabled: true,
    check: () => {
      const invoices = localDatabase.getTable('invoices') as any[];
      return invoices.filter((i: any) => (parseFloat(i.total_ttc) || parseFloat(i.totalTTC) || 0) > 1000000).map(i => ({ ruleId: 'F002', ruleName: 'Montant anormal', severity: 'medium', category: 'amount', message: `Facture ${i.reference || i.id} de ${(parseFloat(i.total_ttc) || parseFloat(i.totalTTC)).toLocaleString()} DA`, details: i, score: 60, timestamp: new Date().toISOString(), acknowledged: false }));
    },
  },
  {
    id: 'F003', name: 'Connexions suspectes', description: 'Tentatives de connexion multiples',
    severity: 'critical', category: 'access', enabled: true,
    check: () => {
      const audit = (JSON.parse(localStorage.getItem('forsa_audit_logs') || '[]') as any[]);
      const recent = audit.filter((a: any) => a.action === 'login' && new Date(a.createdAt) > new Date(Date.now() - 3600000));
      const byUser = new Map<string, number>();
      for (const a of recent) byUser.set(a.userName, (byUser.get(a.userName) || 0) + 1);
      const alerts: FraudAlert[] = [];
      for (const [user, count] of byUser) if (count > 5) alerts.push({ ruleId: 'F003', ruleName: 'Connexions suspectes', severity: 'critical', category: 'access', message: `${count} connexions en 1h par ${user}`, details: { user, count }, score: 95, timestamp: new Date().toISOString(), acknowledged: false });
      return alerts;
    },
  },
  {
    id: 'F004', name: 'Suppression en masse', description: 'Détecte les suppressions massives de données',
    severity: 'high', category: 'pattern', enabled: true,
    check: () => {
      const audit = (JSON.parse(localStorage.getItem('forsa_audit_logs') || '[]') as any[]);
      const recent = audit.filter((a: any) => a.action === 'delete' && new Date(a.createdAt) > new Date(Date.now() - 600000));
      const byTable = new Map<string, number>();
      for (const a of recent) byTable.set(a.tableName, (byTable.get(a.tableName) || 0) + 1);
      const alerts: FraudAlert[] = [];
      for (const [table, count] of byTable) if (count > 10) alerts.push({ ruleId: 'F004', ruleName: 'Suppression en masse', severity: 'high', category: 'pattern', message: `${count} suppressions dans ${table} en 10min`, details: { table, count }, score: 80, timestamp: new Date().toISOString(), acknowledged: false });
      return alerts;
    },
  },
  {
    id: 'F005', name: 'Écart TVA', description: 'TVA collectée trop éloignée de la TVA attendue',
    severity: 'high', category: 'compliance', enabled: true,
    check: () => {
      const invoices = localDatabase.getTable('invoices') as any[];
      const tvaAttendue = invoices.reduce((s: number, i: any) => s + (parseFloat(i.total_ht) || 0) * 0.19, 0);
      const tvaReelle = invoices.reduce((s: number, i: any) => s + ((parseFloat(i.total_ttc) || 0) - (parseFloat(i.total_ht) || 0)), 0);
      if (tvaAttendue === 0) return [];
      const ecart = Math.abs(tvaReelle - tvaAttendue) / tvaAttendue;
      if (ecart > 0.1) return [{ ruleId: 'F005', ruleName: 'Écart TVA', severity: 'high', category: 'compliance', message: `Écart de ${(ecart * 100).toFixed(0)}% entre TVA attendue et réelle`, details: { tvaAttendue, tvaReelle, ecart }, score: 75, timestamp: new Date().toISOString(), acknowledged: false }];
      return [];
    },
  },
  {
    id: 'F006', name: 'Stock négatif', description: 'Détecte les mouvements de stock incohérents',
    severity: 'high', category: 'compliance', enabled: true,
    check: () => {
      const products = localDatabase.getTable('products') as any[];
      const alerts: FraudAlert[] = [];
      for (const p of products) if ((parseFloat(p.stock) || parseFloat(p.quantity) || 0) < 0) alerts.push({ ruleId: 'F006', ruleName: 'Stock négatif', severity: 'high', category: 'compliance', message: `${p.name || p.reference} a un stock de ${p.stock || p.quantity}`, details: p, score: 70, timestamp: new Date().toISOString(), acknowledged: false });
      return alerts;
    },
  },
];

export function runFraudDetection(): FraudAlert[] {
  const allAlerts: FraudAlert[] = [];
  for (const rule of FRAUD_RULES) {
    if (!rule.enabled) continue;
    try {
      const alerts = rule.check();
      allAlerts.push(...alerts);
    } catch (e) { logger.error(`[FRAUD] Erreur règle ${rule.id}`, { error: String(e) }); }
  }
  // Merge with existing unacknowledged alerts
  const existing = getFraudAlerts().filter(a => a.acknowledged);
  const merged = [...allAlerts, ...existing];
  localStorage.setItem(ALERTS_KEY, JSON.stringify(merged));
  if (allAlerts.length > 0) {
    logAudit('create', 'fraud_alerts', '', { count: { from: 0, to: allAlerts.length } }, 'system', 'Système anti-fraude');
    window.dispatchEvent(new CustomEvent('forsa-fraud-alert'));
  }
  return allAlerts;
}

export function getFraudScore(): { score: number; alerts: number; critical: number; high: number } {
  const alerts = getFraudAlerts();
  const unacknowledged = alerts.filter(a => !a.acknowledged);
  const critical = unacknowledged.filter(a => a.severity === 'critical').length;
  const high = unacknowledged.filter(a => a.severity === 'high').length;
  const score = Math.min(100, Math.round((critical * 30 + high * 10 + unacknowledged.length * 2)));
  return { score, alerts: unacknowledged.length, critical, high };
}
