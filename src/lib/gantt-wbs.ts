import { getTasks, getProjects, type Project, type ProjectTask } from './projets';

export interface GanttTask extends ProjectTask {
  projectName: string;
  level: number;
  children: GanttTask[];
  startMs: number;
  endMs: number;
  durationDays: number;
}

export interface GanttViewport {
  startDate: Date;
  endDate: Date;
  totalDays: number;
  tasks: GanttTask[];
}

export interface WBSNode {
  task: ProjectTask;
  children: WBSNode[];
  level: number;
}

export function buildWBS(projectId: string): { roots: WBSNode[]; flat: ProjectTask[] } {
  const all = getTasks(projectId).sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  const map = new Map<string, WBSNode>();
  const roots: WBSNode[] = [];

  all.forEach(t => map.set(t.id, { task: t, children: [], level: 0 }));

  const parentRefs = new Map<string, string>();
  all.forEach(t => {
    if (t.parent_id && t.parent_id !== t.id) parentRefs.set(t.id, t.parent_id);
  });

  function hasCycle(taskId: string, chain: Set<string>): boolean {
    if (chain.has(taskId)) return true;
    const pid = parentRefs.get(taskId);
    if (!pid) return false;
    chain.add(taskId);
    const result = hasCycle(pid, chain);
    chain.delete(taskId);
    return result;
  }

  all.forEach(t => {
    const node = map.get(t.id)!;
    if (t.parent_id && map.has(t.parent_id) && t.parent_id !== t.id && !hasCycle(t.id, new Set())) {
      const parent = map.get(t.parent_id)!;
      parent.children.push(node);
      node.level = parent.level + 1;
    } else {
      roots.push(node);
    }
  });

  function flatten(node: WBSNode, out: ProjectTask[], seen: Set<string>): void {
    if (seen.has(node.task.id)) return;
    seen.add(node.task.id);
    out.push(node.task);
    node.children.forEach(c => flatten(c, out, seen));
  }
  const flat: ProjectTask[] = [];
  const seen = new Set<string>();
  roots.forEach(r => flatten(r, flat, seen));

  return { roots, flat };
}

export function buildGantt(projectId: string): GanttViewport {
  const project = getProjects().find(p => p.id === projectId);
  const { flat: tasks } = buildWBS(projectId);

  if (tasks.length === 0) {
    const now = new Date();
    const end = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return { startDate: now, endDate: end, totalDays: 30, tasks: [] };
  }

  const projectStart = project?.start_date ? new Date(project.start_date) : new Date();
  const projectEnd = project?.end_date ? new Date(project.end_date) : new Date(projectStart.getTime() + 90 * 24 * 60 * 60 * 1000);

  const ganttTasks: GanttTask[] = tasks.map(t => {
    const start = t.start_date ? new Date(t.start_date) : projectStart;
    const end = t.due_date ? new Date(t.due_date) : t.start_date
      ? new Date(start.getTime() + Math.max(1, t.estimated_hours / 8) * 24 * 60 * 60 * 1000)
      : projectEnd;
    const durationDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)));

    const node = getTaskNode(t.id, tasks);
    return {
      ...t,
      projectName: project?.name || '',
      level: node.level,
      children: [],
      startMs: start.getTime(),
      endMs: end.getTime(),
      durationDays,
    };
  });

  const sorted = ganttTasks.sort((a, b) => {
    if (a.level !== b.level) return a.level - b.level;
    return a.startMs - b.startMs;
  });

  return {
    startDate: new Date(projectStart),
    endDate: new Date(projectEnd),
    totalDays: Math.max(1, Math.round((projectEnd.getTime() - projectStart.getTime()) / (24 * 60 * 60 * 1000))),
    tasks: sorted,
  };
}

export function generateWBSNumber(node: WBSNode, prefix: string = ''): string {
  if (!prefix) {
    const rootIdx = 1;
    return `${rootIdx}.1`;
  }
  const parts = prefix.split('.');
  const parent = parts.slice(0, -1).join('.');
  const siblings = node.level === 0 ? [] : [];
  return prefix;
}

export function computeProjectProgress(projectId: string): { completed: number; total: number; percent: number } {
  const tasks = getTasks(projectId);
  const completed = tasks.filter(t => t.status === 'termine').length;
  const total = tasks.length;
  return { completed, total, percent: total > 0 ? Math.round((completed / total) * 100) : 0 };
}

export function getCriticalPath(projectId: string): ProjectTask[] {
  const tasks = getTasks(projectId);
  if (tasks.length === 0) return [];

  const sorted = [...tasks].sort((a, b) => {
    const aEnd = a.due_date ? new Date(a.due_date).getTime() : Infinity;
    const bEnd = b.due_date ? new Date(b.due_date).getTime() : Infinity;
    return aEnd - bEnd;
  });

  const path: ProjectTask[] = [];
  let current: ProjectTask | undefined;

  for (const t of sorted) {
    if (!current) { current = t; path.push(t); continue; }
    if (t.depends_on === current.id) { current = t; path.push(t); }
  }

  return path.length > 0 ? path : [sorted[0]];
}

function getTaskNode(taskId: string, allTasks: ProjectTask[]): { level: number } {
  const task = allTasks.find(t => t.id === taskId);
  if (!task || !task.parent_id) return { level: 0 };
  const parent = allTasks.find(t => t.id === task.parent_id);
  if (!parent) return { level: 0 };
  return { level: getTaskNode(parent.id, allTasks).level + 1 };
}
