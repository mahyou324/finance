import { describe, it, expect, beforeEach, vi } from 'vitest';

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { store = {}; }),
    get length() { return Object.keys(store).length; },
    key: vi.fn((index: number) => Object.keys(store)[index] || null),
  };
})();
Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock });

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', {
    value: { getRandomValues: (arr: Uint32Array) => { for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 0xFFFFFFFF); } },
  });
}
if (typeof window !== 'undefined' && !window.dispatchEvent) {
  (window as any).dispatchEvent = vi.fn();
}

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { buildWBS, buildGantt, computeProjectProgress, getCriticalPath } from '@/lib/gantt-wbs';

function seedData(projects: any[], tasks: any[]) {
  localStorageMock.setItem('forsa_finance_projects', JSON.stringify(projects));
  localStorageMock.setItem('forsa_finance_project_tasks', JSON.stringify(tasks));
}

describe('GanttWBS', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  describe('buildWBS', () => {
    it('retourne une structure vide quand pas de tâches', () => {
      seedData([{ id: 'proj-1', name: 'Test' }], []);
      const { roots, flat } = buildWBS('proj-1');
      expect(roots).toHaveLength(0);
      expect(flat).toHaveLength(0);
    });

    it('construit une hiérarchie parent-enfant', () => {
      seedData(
        [{ id: 'proj-1', name: 'Test' }],
        [
          { id: 't1', project_id: 'proj-1', name: 'Tâche 1', parent_id: undefined, progression: 0, created_at: '2024-01-01', updated_at: '2024-01-01' },
          { id: 't2', project_id: 'proj-1', name: 'Sous-tâche 1.1', parent_id: 't1', progression: 0, created_at: '2024-01-02', updated_at: '2024-01-02' },
          { id: 't3', project_id: 'proj-1', name: 'Sous-tâche 1.1.1', parent_id: 't2', progression: 0, created_at: '2024-01-03', updated_at: '2024-01-03' },
          { id: 't4', project_id: 'proj-1', name: 'Tâche 2', parent_id: undefined, progression: 0, created_at: '2024-01-04', updated_at: '2024-01-04' },
        ]
      );
      const { roots, flat } = buildWBS('proj-1');
      expect(roots).toHaveLength(2);
      expect(flat).toHaveLength(4);
      expect(roots[0].children).toHaveLength(1);
      expect(roots[0].children[0].children).toHaveLength(1);
      expect(roots[0].children[0].children[0].task.name).toBe('Sous-tâche 1.1.1');
    });

    it('gère les références parent_id circulaires', () => {
      seedData(
        [{ id: 'proj-1', name: 'Test' }],
        [
          { id: 't1', project_id: 'proj-1', name: 'Tâche 1', parent_id: 't1', progression: 0, created_at: '2024-01-01', updated_at: '2024-01-01' },
        ]
      );
      const { roots, flat } = buildWBS('proj-1');
      expect(roots).toHaveLength(1);
      expect(flat).toHaveLength(1);
    });
  });

  describe('buildGantt', () => {
    it('retourne un viewport avec des dates par défaut quand pas de tâches', () => {
      seedData([{ id: 'proj-1', name: 'Test' }], []);
      const gantt = buildGantt('proj-1');
      expect(gantt.totalDays).toBeGreaterThanOrEqual(30);
      expect(gantt.tasks).toHaveLength(0);
    });

    it('calcule la durée des tâches avec dates', () => {
      seedData(
        [{ id: 'proj-1', name: 'Test', start_date: '2024-01-01', end_date: '2024-03-31' }],
        [
          { id: 't1', project_id: 'proj-1', name: 'Tâche 1', start_date: '2024-01-01', due_date: '2024-01-15', estimated_hours: 40, progression: 0, created_at: '2024-01-01', updated_at: '2024-01-01' },
        ]
      );
      const gantt = buildGantt('proj-1');
      expect(gantt.tasks).toHaveLength(1);
      expect(gantt.tasks[0].durationDays).toBeGreaterThanOrEqual(14);
      expect(gantt.tasks[0].name).toBe('Tâche 1');
    });
  });

  describe('computeProjectProgress', () => {
    it('retourne 0% pour un projet sans tâches', () => {
      seedData([{ id: 'proj-1', name: 'Test' }], []);
      const progress = computeProjectProgress('proj-1');
      expect(progress.total).toBe(0);
      expect(progress.percent).toBe(0);
    });

    it('calcule le pourcentage de progression', () => {
      seedData(
        [{ id: 'proj-1', name: 'Test' }],
        [
          { id: 't1', project_id: 'proj-1', name: 'T1', status: 'a_faire', progression: 0, created_at: '2024-01-01', updated_at: '2024-01-01' },
          { id: 't2', project_id: 'proj-1', name: 'T2', status: 'a_faire', progression: 0, created_at: '2024-01-02', updated_at: '2024-01-02' },
          { id: 't3', project_id: 'proj-1', name: 'T3', status: 'termine', progression: 100, created_at: '2024-01-03', updated_at: '2024-01-03' },
        ]
      );
      const progress = computeProjectProgress('proj-1');
      expect(progress.total).toBe(3);
      expect(progress.completed).toBe(1);
      expect(progress.percent).toBe(33);
    });
  });

  describe('getCriticalPath', () => {
    it('retourne un chemin critique vide si pas de tâches', () => {
      seedData([{ id: 'proj-1', name: 'Test' }], []);
      expect(getCriticalPath('proj-1')).toHaveLength(0);
    });

    it('retourne la tâche la plus urgente (1ère échéance) comme chemin par défaut', () => {
      seedData(
        [{ id: 'proj-1', name: 'Test' }],
        [
          { id: 't1', project_id: 'proj-1', name: 'T1', due_date: '2024-02-01', progression: 0, created_at: '2024-01-01', updated_at: '2024-01-01' },
          { id: 't2', project_id: 'proj-1', name: 'T2', due_date: '2024-03-01', progression: 0, created_at: '2024-01-02', updated_at: '2024-01-02' },
          { id: 't3', project_id: 'proj-1', name: 'T3', due_date: '2024-01-15', progression: 0, created_at: '2024-01-03', updated_at: '2024-01-03' },
        ]
      );
      const path = getCriticalPath('proj-1');
      expect(path).toHaveLength(1);
      expect(path[0].id).toBe('t3');
    });

    it('suit les dépendances entre tâches', () => {
      seedData(
        [{ id: 'proj-1', name: 'Test' }],
        [
          { id: 't1', project_id: 'proj-1', name: 'T1', due_date: '2024-02-01', progression: 0, created_at: '2024-01-01', updated_at: '2024-01-01' },
          { id: 't2', project_id: 'proj-1', name: 'T2', due_date: '2024-03-01', depends_on: 't1', progression: 0, created_at: '2024-01-02', updated_at: '2024-01-02' },
          { id: 't3', project_id: 'proj-1', name: 'T3', due_date: '2024-04-01', depends_on: 't2', progression: 0, created_at: '2024-01-03', updated_at: '2024-01-03' },
        ]
      );
      const path = getCriticalPath('proj-1');
      expect(path).toHaveLength(3);
      expect(path[0].id).toBe('t1');
      expect(path[1].id).toBe('t2');
      expect(path[2].id).toBe('t3');
    });
  });
});
