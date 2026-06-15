import { localDatabase } from './database';
import { logger } from './logger';
import { logAudit } from './audit-trail';

export type WorkflowStatus = 'brouillon' | 'en_attente' | 'valide_n1' | 'valide_n2' | 'valide_n3' | 'approuve' | 'rejete' | 'annule';
export type WorkflowModule = 'conges' | 'absence' | 'achat' | 'facture' | 'depense' | 'embauche' | 'prime' | 'avance_salaire' | 'devis';

export interface WorkflowStep {
  level: number;
  label: string;
  approverRole: string;
  approvedAt?: string;
  approvedBy?: string;
  approvedByName?: string;
  comment?: string;
}

export interface WorkflowRequest {
  id: string;
  module: WorkflowModule;
  title: string;
  description: string;
  requesterId: string;
  requesterName: string;
  amount?: number;
  currency?: string;
  referenceId?: string;
  referenceTable?: string;
  status: WorkflowStatus;
  steps: WorkflowStep[];
  currentLevel: number;
  maxLevel: number;
  createdAt: string;
  updatedAt: string;
  attachments?: string[];
}

const WORKFLOW_KEY = 'forsa_workflow_requests';
const NOTIF_KEY = 'forsa_workflow_notifications';

const MODULE_WORKFLOWS: Record<WorkflowModule, { levels: number; steps: WorkflowStep[] }> = {
  conges: {
    levels: 2,
    steps: [
      { level: 1, label: 'Validation hiérarchique', approverRole: 'manager' },
      { level: 2, label: 'Validation RH', approverRole: 'hr_manager' },
    ],
  },
  absence: {
    levels: 2,
    steps: [
      { level: 1, label: 'Validation hiérarchique', approverRole: 'manager' },
      { level: 2, label: 'Validation RH', approverRole: 'hr_manager' },
    ],
  },
  achat: {
    levels: 3,
    steps: [
      { level: 1, label: 'Validation chef de service', approverRole: 'manager' },
      { level: 2, label: 'Validation direction financière', approverRole: 'accountant' },
      { level: 3, label: 'Validation DG', approverRole: 'admin' },
    ],
  },
  facture: {
    levels: 2,
    steps: [
      { level: 1, label: 'Validation comptable', approverRole: 'accountant' },
      { level: 2, label: 'Validation direction', approverRole: 'admin' },
    ],
  },
  depense: {
    levels: 3,
    steps: [
      { level: 1, label: 'Validation hiérarchique', approverRole: 'manager' },
      { level: 2, label: 'Validation financière', approverRole: 'accountant' },
      { level: 3, label: 'Validation DG', approverRole: 'admin' },
    ],
  },
  embauche: {
    levels: 3,
    steps: [
      { level: 1, label: 'Validation RH', approverRole: 'hr_manager' },
      { level: 2, label: 'Validation direction', approverRole: 'admin' },
      { level: 3, label: 'Validation DG', approverRole: 'super_admin' },
    ],
  },
  prime: {
    levels: 2,
    steps: [
      { level: 1, label: 'Validation hiérarchique', approverRole: 'manager' },
      { level: 2, label: 'Validation RH/Direction', approverRole: 'admin' },
    ],
  },
  avance_salaire: {
    levels: 3,
    steps: [
      { level: 1, label: 'Validation hiérarchique', approverRole: 'manager' },
      { level: 2, label: 'Validation RH', approverRole: 'hr_manager' },
      { level: 3, label: 'Validation direction', approverRole: 'admin' },
    ],
  },
  devis: {
    levels: 2,
    steps: [
      { level: 1, label: 'Validation commerciale', approverRole: 'manager' },
      { level: 2, label: 'Validation direction', approverRole: 'admin' },
    ],
  },
};

const MODULE_LABELS: Record<WorkflowModule, string> = {
  conges: 'Congés', absence: 'Absence', achat: 'Achat', facture: 'Facture',
  depense: 'Dépense', embauche: 'Embauche', prime: 'Prime', avance_salaire: 'Avance sur salaire', devis: 'Devis',
};

export function getModuleLabel(m: WorkflowModule): string { return MODULE_LABELS[m]; }
export function getModuleWorkflow(m: WorkflowModule) { return MODULE_WORKFLOWS[m]; }

function genId(): string { return `wf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

export function createWorkflowRequest(params: {
  module: WorkflowModule;
  title: string;
  description: string;
  requesterId: string;
  requesterName: string;
  amount?: number;
  referenceId?: string;
  referenceTable?: string;
}): WorkflowRequest {
  const wf = MODULE_WORKFLOWS[params.module];
  const steps = wf.steps.map(s => ({ ...s }));
  const request: WorkflowRequest = {
    id: genId(),
    ...params,
    status: 'en_attente',
    steps,
    currentLevel: 1,
    maxLevel: wf.levels,
    currency: 'DZD',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const requests = getAllRequests();
  requests.unshift(request);
  localStorage.setItem(WORKFLOW_KEY, JSON.stringify(requests));
  notifyApprovers(request);
  logAudit('create', 'workflow_requests', request.id, {}, params.requesterId, params.requesterName);
  logger.info(`[WORKFLOW] Demande créée: ${params.title}`);
  return request;
}

export function getAllRequests(): WorkflowRequest[] {
  try { return JSON.parse(localStorage.getItem(WORKFLOW_KEY) || '[]'); } catch { return []; }
}

export function getRequestsForUser(userId: string, role: string): WorkflowRequest[] {
  const all = getAllRequests();
  return all.filter(r => {
    if (r.requesterId === userId) return true;
    const currentStep = r.steps[r.currentLevel - 1];
    if (!currentStep) return false;
    return currentStep.approverRole === role && r.status === 'en_attente';
  });
}

export function getRequestById(id: string): WorkflowRequest | undefined {
  return getAllRequests().find(r => r.id === id);
}

export function approveRequest(id: string, userId: string, userName: string, comment?: string): WorkflowRequest | null {
  const requests = getAllRequests();
  const idx = requests.findIndex(r => r.id === id);
  if (idx === -1) return null;
  const req = requests[idx];
  if (req.status !== 'en_attente') return null;

  const step = req.steps[req.currentLevel - 1];
  if (!step) return null;
  step.approvedAt = new Date().toISOString();
  step.approvedBy = userId;
  step.approvedByName = userName;
  step.comment = comment;

  if (req.currentLevel >= req.maxLevel) {
    req.status = 'approuve';
  } else {
    req.status = `valide_n${req.currentLevel}` as WorkflowStatus;
    req.currentLevel++;
  }
  req.updatedAt = new Date().toISOString();
  requests[idx] = req;
  localStorage.setItem(WORKFLOW_KEY, JSON.stringify(requests));
  notifyRequester(req, req.status === 'approuve' ? 'approuvée' : `validée (niveau ${req.currentLevel - 1}/${req.maxLevel})`);
  logAudit('update', 'workflow_requests', id, { status: { from: 'en_attente', to: req.status } }, userId, userName);
  return req;
}

export function rejectRequest(id: string, userId: string, userName: string, comment: string): WorkflowRequest | null {
  const requests = getAllRequests();
  const idx = requests.findIndex(r => r.id === id);
  if (idx === -1) return null;
  const req = requests[idx];
  req.status = 'rejete';
  req.updatedAt = new Date().toISOString();
  const step = req.steps[req.currentLevel - 1];
  if (step) { step.comment = comment; step.approvedBy = userId; step.approvedByName = userName; }
  requests[idx] = req;
  localStorage.setItem(WORKFLOW_KEY, JSON.stringify(requests));
  notifyRequester(req, `rejetée: ${comment}`);
  logAudit('update', 'workflow_requests', id, { status: { from: 'en_attente', to: 'rejete' } }, userId, userName);
  return req;
}

export function cancelRequest(id: string, userId: string): boolean {
  const requests = getAllRequests();
  const idx = requests.findIndex(r => r.id === id && r.requesterId === userId);
  if (idx === -1) return false;
  requests[idx].status = 'annule';
  requests[idx].updatedAt = new Date().toISOString();
  localStorage.setItem(WORKFLOW_KEY, JSON.stringify(requests));
  return true;
}

function notifyApprovers(request: WorkflowRequest): void {
  const step = request.steps[0];
  if (!step) return;
  addNotification({ userId: request.requesterId, title: `Nouvelle demande: ${request.title}`, message: `${request.requesterName} a soumis une demande ${getModuleLabel(request.module)}`, requestId: request.id, type: 'approval' });
}

function notifyRequester(request: WorkflowRequest, action: string): void {
  addNotification({ userId: request.requesterId, title: `Demande ${action}`, message: `Votre demande "${request.title}" a été ${action}`, requestId: request.id, type: 'info' });
}

interface Notification { id: string; userId: string; title: string; message: string; requestId: string; type: 'approval' | 'info' | 'urgent'; read: boolean; createdAt: string; }

export function addNotification(n: Omit<Notification, 'id' | 'read' | 'createdAt'>): void {
  const notifs = getNotifications(n.userId);
  notifs.unshift({ ...n, id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, read: false, createdAt: new Date().toISOString() });
  localStorage.setItem(`${NOTIF_KEY}_${n.userId}`, JSON.stringify(notifs));
  window.dispatchEvent(new CustomEvent('forsa-workflow-notification'));
}

export function getNotifications(userId: string): Notification[] {
  try { return JSON.parse(localStorage.getItem(`${NOTIF_KEY}_${userId}`) || '[]'); } catch { return []; }
}

export function markNotifRead(notifId: string, userId: string): void {
  const notifs = getNotifications(userId);
  const n = notifs.find(x => x.id === notifId);
  if (n) { n.read = true; localStorage.setItem(`${NOTIF_KEY}_${userId}`, JSON.stringify(notifs)); }
}

export function getPendingCount(userId: string, role: string): number {
  return getRequestsForUser(userId, role).filter(r => r.status === 'en_attente' && r.requesterId !== userId).length;
}
