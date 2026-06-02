// Tests Anti-Fraude — 6 règles, score, alertes
import { describe, it, expect, beforeEach } from 'vitest';
import { getFraudAlerts, FRAUD_RULES, getFraudScore } from '@/lib/anti-fraud';

describe('Anti-Fraude — Règles', () => {
  beforeEach(() => {
    localStorage.removeItem('forsa_fraud_alerts');
  });

  it('6 règles de détection existent', () => {
    expect(FRAUD_RULES).toHaveLength(6);
  });

  it('chaque règle a un id unique', () => {
    const ids = FRAUD_RULES.map(r => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('chaque règle a un severity valide', () => {
    const valid = ['low', 'medium', 'high', 'critical'];
    for (const rule of FRAUD_RULES) {
      expect(valid).toContain(rule.severity);
    }
  });

  it('chaque règle a un category valide', () => {
    const valid = ['duplicate', 'amount', 'frequency', 'pattern', 'access', 'compliance'];
    for (const rule of FRAUD_RULES) {
      expect(valid).toContain(rule.category);
    }
  });

  it('règle F001: Facture en double', () => {
    const rule = FRAUD_RULES.find(r => r.id === 'F001');
    expect(rule).toBeDefined();
    expect(rule!.name).toBe('Facture en double');
    expect(rule!.severity).toBe('high');
  });

  it('règle F002: Montant anormal (seuil 1M DA)', () => {
    const rule = FRAUD_RULES.find(r => r.id === 'F002');
    expect(rule).toBeDefined();
    expect(rule!.severity).toBe('medium');
  });

  it('règle F003: Connexions suspectes (5+/h)', () => {
    const rule = FRAUD_RULES.find(r => r.id === 'F003');
    expect(rule).toBeDefined();
    expect(rule!.severity).toBe('critical');
  });

  it('règle F004: Suppression en masse (10+/10min)', () => {
    const rule = FRAUD_RULES.find(r => r.id === 'F004');
    expect(rule).toBeDefined();
    expect(rule!.severity).toBe('high');
  });

  it('règle F005: Écart TVA (>10%)', () => {
    const rule = FRAUD_RULES.find(r => r.id === 'F005');
    expect(rule).toBeDefined();
    expect(rule!.severity).toBe('high');
  });

  it('règle F006: Stock négatif', () => {
    const rule = FRAUD_RULES.find(r => r.id === 'F006');
    expect(rule).toBeDefined();
    expect(rule!.severity).toBe('high');
  });
});

describe('Anti-Fraude — Alertes', () => {
  beforeEach(() => {
    localStorage.removeItem('forsa_fraud_alerts');
  });

  it('getFraudAlerts retourne tableau vide initialement', () => {
    expect(getFraudAlerts()).toEqual([]);
  });

  it('getFraudScore retourne 0 quand pas d\'alertes', () => {
    const score = getFraudScore();
    expect(score.score).toBe(0);
    expect(score.alerts).toBe(0);
    expect(score.critical).toBe(0);
    expect(score.high).toBe(0);
  });
});
