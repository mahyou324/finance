import { describe, it, expect, beforeEach } from 'vitest';
import { getProjects, createProject, getTasks, createTask, getTimesheets, addTimesheetEntry } from '@/lib/projets';
import { localDatabase } from '@/lib/database';

beforeEach(() => { localStorage.clear(); });

describe('Projets — CRUD', () => {
  it('getProjects retourne liste vide initialement', () => {
    expect(getProjects()).toEqual([]);
  });

  it('createProject crée un projet', () => {
    const p = createProject({ name: 'Projet Alpha', description: 'Description' });
    expect(p.id).toBeDefined();
    expect(p.name).toBe('Projet Alpha');
    expect(getProjects()).toHaveLength(1);
  });

  it('createProject with client and budget', () => {
    const p = createProject({ name: 'Client Proj', client_id: 'c1', budget: 500000 } as any);
    expect(p.client_id).toBe('c1');
    expect(p.budget).toBe(500000);
  });
});

describe('Projets — Tasks', () => {
  it('createTask crée une tâche liée à un projet', () => {
    const proj = createProject({ name: 'Project' });
    const task = createTask({ project_id: proj.id, name: 'Faire X', assigned_to: 'e1' });
    expect(task.id).toBeDefined();
    expect(task.name).toBe('Faire X');
    expect(task.project_id).toBe(proj.id);
  });

  it('getTasks retourne les tâches filtrées par projet', () => {
    const p1id = 'proj-test-1';
    const p2id = 'proj-test-2';
    localDatabase.insert('projects', { id: p1id, name: 'P1', status: 'planifie', created_at: '2026-01-01', updated_at: '2026-01-01' });
    localDatabase.insert('projects', { id: p2id, name: 'P2', status: 'planifie', created_at: '2026-01-01', updated_at: '2026-01-01' });
    createTask({ project_id: p1id, name: 'T1' });
    createTask({ project_id: p1id, name: 'T2' });
    createTask({ project_id: p2id, name: 'T3' });
    expect(getTasks(p1id)).toHaveLength(2);
    expect(getTasks()).toHaveLength(3);
  });
});

describe('Projets — Timesheets', () => {
  it('addTimesheetEntry crée une entrée', () => {
    const ts = addTimesheetEntry({ project_id: 'proj-1', employee_id: 'e1', hours: 7.5, date: '2026-01-15', description: 'Dev' });
    expect(ts.id).toBeDefined();
    expect(ts.hours).toBe(7.5);
    expect(getTimesheets()).toHaveLength(1);
  });

  it('getTimesheets filtre par employé', () => {
    addTimesheetEntry({ employee_id: 'e1', hours: 5, date: '2026-01-15', description: 'T1' } as any);
    addTimesheetEntry({ employee_id: 'e2', hours: 3, date: '2026-01-15', description: 'T2' } as any);
    expect(getTimesheets('e1')).toHaveLength(1);
    expect(getTimesheets()).toHaveLength(2);
  });
});
