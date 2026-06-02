import { describe, it, expect, beforeEach } from 'vitest';
import { createBudget, getBudgets, updateBudget, updateBudgetLine, addScenario, computeTracking, getTrackings, deleteBudget } from '@/lib/budget';
import { localDatabase } from '@/lib/database';

beforeEach(() => { localStorage.clear(); });

describe('Budget — CRUD', () => {
  it('createBudget crée un budget avec scénario réaliste', () => {
    const b = createBudget(2025, 'Budget 2025');
    expect(b.year).toBe(2025);
    expect(b.title).toBe('Budget 2025');
    expect(b.status).toBe('brouillon');
    expect(b.scenarios).toHaveLength(1);
    expect(b.scenarios[0].type).toBe('realiste');
    expect(b.scenarios[0].lines.length).toBeGreaterThan(0);
  });

  it('getBudgets retourne tous les budgets', () => {
    createBudget(2025, 'B1');
    createBudget(2026, 'B2');
    expect(getBudgets()).toHaveLength(2);
  });

  it('updateBudget modifie le statut', () => {
    const b = createBudget(2025, 'Test');
    const updated = updateBudget(b.id, { status: 'actif' });
    expect(updated?.status).toBe('actif');
    expect(getBudgets()[0].status).toBe('actif');
  });

  it('updateBudgetLine modifie le montant annuel', () => {
    const b = createBudget(2025, 'Test');
    const line = b.scenarios[0].lines[0];
    const updated = updateBudgetLine(b.id, b.scenarios[0].id, line.id, { annualAmount: 100000 });
    const lineAfter = updated?.scenarios[0].lines.find(l => l.id === line.id);
    expect(lineAfter?.annualAmount).toBe(100000);
    expect(lineAfter?.monthlyAmounts[0]).toBe(Math.round(100000 / 12));
  });

  it('addScenario duplique avec coefficient', () => {
    const b = createBudget(2025, 'Test');
    const updated = addScenario(b.id, 'Optimiste', 'optimiste', 1.2);
    expect(updated?.scenarios).toHaveLength(2);
    const added = updated?.scenarios.find(s => s.type === 'optimiste');
    expect(added).toBeTruthy();
  });

  it('deleteBudget supprime budget', () => {
    const b = createBudget(2025, 'Test');
    expect(getBudgets()).toHaveLength(1);
    deleteBudget(b.id);
    expect(getBudgets()).toHaveLength(0);
  });
});

describe('Budget — Tracking', () => {
  it('computeTracking retourne des trackings', () => {
    const b = createBudget(2025, 'Test');
    updateBudget(b.id, { status: 'actif' });
    const trackings = computeTracking(b.id);
    expect(trackings.length).toBeGreaterThan(0);
    expect(trackings[0].budgetId).toBe(b.id);
    expect(trackings[0].month).toBeGreaterThanOrEqual(0);
    expect(trackings[0].month).toBeLessThan(12);
  });

  it('getTrackings retourne les trackings enregistrés', () => {
    const b = createBudget(2025, 'Test');
    updateBudget(b.id, { status: 'actif' });
    computeTracking(b.id);
    expect(getTrackings().length).toBeGreaterThan(0);
  });
});
