import { localDatabase } from './database';

const TABLE = 'projects';
const TASK_TABLE = 'project_tasks';
const TIMESHEET_TABLE = 'timesheets';

export interface Project {
  id: string; name: string; description: string; client_id?: string; client_name?: string;
  status: 'planifie' | 'en_cours' | 'termine' | 'suspendu';
  budget: number; start_date?: string; end_date?: string;
  created_at: string; updated_at: string;
}

export interface ProjectTask {
  id: string; project_id: string; name: string; description: string;
  assigned_to?: string; status: 'a_faire' | 'en_cours' | 'termine';
  priority: 'basse' | 'moyenne' | 'haute' | 'critique';
  estimated_hours: number; start_date?: string; due_date?: string;
  parent_id?: string; depends_on?: string; progression: number;
  created_at: string; updated_at: string;
}

export interface TimesheetEntry {
  id: string; employee_id: string; employee_name: string;
  project_id: string; task_id?: string; date: string;
  hours: number; description: string;
  billable: boolean; approved: boolean;
  created_at: string; updated_at: string;
}

export function getProjects(): Project[] {
  return localDatabase.getTable(TABLE) as Project[];
}

export function createProject(data: Partial<Project>): Project {
  const p = { ...data, id: `proj-${Date.now()}`, status: 'planifie', created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as Project;
  return localDatabase.insert(TABLE, p as any) as Project;
}

export function getTasks(projectId?: string): ProjectTask[] {
  const tasks = localDatabase.getTable(TASK_TABLE) as ProjectTask[];
  return projectId ? tasks.filter(t => t.project_id === projectId) : tasks;
}

export function createTask(data: Partial<ProjectTask>): ProjectTask {
  const t = { ...data, id: `task-${Date.now()}`, status: 'a_faire', progression: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as ProjectTask;
  return localDatabase.insert(TASK_TABLE, t as any) as ProjectTask;
}

export function getTimesheets(employeeId?: string): TimesheetEntry[] {
  const ts = localDatabase.getTable(TIMESHEET_TABLE) as TimesheetEntry[];
  return employeeId ? ts.filter(t => t.employee_id === employeeId) : ts;
}

export function addTimesheetEntry(data: Partial<TimesheetEntry>): TimesheetEntry {
  const t = { ...data, id: `ts-${Date.now()}`, approved: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as TimesheetEntry;
  return localDatabase.insert(TIMESHEET_TABLE, t as any) as TimesheetEntry;
}
