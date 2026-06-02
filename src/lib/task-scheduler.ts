import { logger } from './logger';
import { notificationEngine } from './notification-engine';
import { localDatabase } from './database';

export interface ScheduledTask {
  id: string;
  name: string;
  description: string;
  type: 'backup' | 'reminder' | 'report' | 'cleanup' | 'sync';
  cron: string;
  enabled: boolean;
  lastRun: number | null;
  nextRun: number;
  config: Record<string, any>;
  createdAt: number;
}

export interface TaskLog {
  id: string;
  taskId: string;
  startedAt: number;
  completedAt: number | null;
  success: boolean;
  error?: string;
}

const TASKS_KEY = 'forsa_scheduled_tasks';
const LOGS_KEY = 'forsa_task_logs';

function parseCron(cron: string, now: Date = new Date()): number {
  const parts = cron.split(' ');
  if (parts.length < 5) return now.getTime() + 86400000;

  const [min, hour, dom, month, dow] = parts;
  const next = new Date(now);

  if (min !== '*') next.setMinutes(parseInt(min), 0, 0);
  else next.setMinutes(0, 0, 0);

  if (hour !== '*') next.setHours(parseInt(hour));
  else next.setHours(0, 0, 0);

  if (next <= now) {
    if (hour !== '*') next.setDate(next.getDate() + 1);
    else next.setHours(next.getHours() + 1);
  }

  return next.getTime();
}

function getTasks(): ScheduledTask[] {
  try {
    const raw = localStorage.getItem(TASKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveTasks(tasks: ScheduledTask[]): void {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

function getLogs(): TaskLog[] {
  try {
    const raw = localStorage.getItem(LOGS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveLogs(logs: TaskLog[]): void {
  localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
}

const defaultTasks: Omit<ScheduledTask, 'id' | 'createdAt' | 'lastRun' | 'nextRun' | 'enabled'>[] = [
  {
    name: 'Sauvegarde automatique',
    description: 'Sauvegarde complète des données toutes les 24h',
    type: 'backup',
    cron: '0 2 * * *',
    config: {},
  },
  {
    name: 'Rappel échéances factures',
    description: 'Vérifie les factures en attente et notifie les échéances',
    type: 'reminder',
    cron: '0 8 * * *',
    config: {},
  },
  {
    name: 'Nettoyage des logs',
    description: 'Supprime les logs d\'audit et de tâches de plus de 90 jours',
    type: 'cleanup',
    cron: '0 3 1 * *',
    config: { maxAge: 90 },
  },
];

export const taskScheduler = {
  getTasks,

  getLogs,

  initialize(): void {
    const existing = getTasks();
    if (existing.length > 0) return;

    const now = Date.now();
    const tasks: ScheduledTask[] = defaultTasks.map((t, i) => ({
      ...t,
      id: `task_${i}_${now}`,
      createdAt: now,
      lastRun: null,
      nextRun: parseCron(t.cron, new Date(now)),
      enabled: true,
    }));
    saveTasks(tasks);
    logger.info('[SCHEDULER] Tâches initialisées', { count: tasks.length });
  },

  addTask(task: Omit<ScheduledTask, 'id' | 'createdAt' | 'lastRun' | 'nextRun'>): ScheduledTask {
    const tasks = getTasks();
    const now = Date.now();
    const t: ScheduledTask = {
      ...task,
      id: `task_${now}_${Math.random().toString(36).substr(2, 6)}`,
      createdAt: now,
      lastRun: null,
      nextRun: parseCron(task.cron),
    };
    tasks.push(t);
    saveTasks(tasks);
    return t;
  },

  removeTask(id: string): void {
    saveTasks(getTasks().filter(t => t.id !== id));
  },

  toggleTask(id: string): void {
    const tasks = getTasks();
    const t = tasks.find(task => task.id === id);
    if (t) { t.enabled = !t.enabled; saveTasks(tasks); }
  },

  async runTask(taskId: string): Promise<boolean> {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return false;

    const log: TaskLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      taskId: task.id,
      startedAt: Date.now(),
      completedAt: null,
      success: false,
    };

    try {
      const logs = getLogs();

      if (task.type === 'backup') {
        const backup = localDatabase.backup();
        logger.info('[SCHEDULER] Backup auto effectué', { tables: backup.tables.length });
      } else if (task.type === 'reminder') {
        const invoices = localDatabase.getTable('invoices') as any[];
        const now = Date.now();
        for (const inv of invoices) {
          if (inv.status === 'En attente' && inv.dueDate) {
            const due = new Date(inv.dueDate).getTime();
            if (due > now && due - now < 86400000 * 3) {
              notificationEngine.add({
                title: 'Échéance imminente',
                message: `Facture ${inv.number} — ${inv.clientName}`,
                type: 'warning',
                category: 'echeance',
              });
            }
          }
        }
      } else if (task.type === 'cleanup') {
        const maxAge = (task.config.maxAge || 90) * 86400000;
        const cutoff = Date.now() - maxAge;
        const auditLogs = localDatabase.getTable('audit_logs') as any[];
        const filtered = auditLogs.filter((l: any) => new Date(l.created_at).getTime() > cutoff);
        localDatabase.setTable('audit_logs', filtered);
        const oldLogs = getLogs().filter(l => l.startedAt > cutoff);
        saveLogs(oldLogs);
      }

      log.success = true;
      log.completedAt = Date.now();
      logs.push(log);
      if (logs.length > 100) logs.splice(0, logs.length - 100);
      saveLogs(logs);

      task.lastRun = Date.now();
      task.nextRun = parseCron(task.cron);
      saveTasks(tasks);

      return true;
    } catch (e) {
      log.success = false;
      log.error = String(e);
      log.completedAt = Date.now();
      const logs = getLogs();
      logs.push(log);
      if (logs.length > 100) logs.splice(0, logs.length - 100);
      saveLogs(logs);
      logger.error('[SCHEDULER] Tâche échouée', { task: task.name, error: String(e) });
      return false;
    }
  },

  tick(): void {
    const tasks = getTasks();
    const now = Date.now();
    for (const task of tasks) {
      if (task.enabled && task.nextRun <= now) {
        this.runTask(task.id);
      }
    }
  },

  start(intervalMs: number = 60000): () => void {
    this.initialize();
    const id = setInterval(() => this.tick(), intervalMs);
    this.tick();
    logger.info('[SCHEDULER] Démarré', { interval: intervalMs });
    return () => clearInterval(id);
  },
};
