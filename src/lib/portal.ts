// Portail Client/Fournisseur externe
import { localDatabase } from './database';
import { logger } from './logger';
import { logAudit } from './audit-trail';

export type PortalType = 'client' | 'supplier';

export interface PortalAccess {
  id: string;
  entityId: string;
  entityName: string;
  portalType: PortalType;
  email: string;
  accessCode: string;
  isActive: boolean;
  allowedModules: string[];
  lastAccess?: string;
  accessCount: number;
  createdAt: string;
  expiresAt?: string;
}

export interface PortalSession {
  accessId: string;
  entityId: string;
  entityName: string;
  portalType: PortalType;
  email: string;
  createdAt: string;
}

const PORTAL_KEY = 'forsa_portal_access';
const PORTAL_SESSION_KEY = 'forsa_portal_session';

function genId(): string { return `portal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function genCode(): string { return Math.random().toString(36).toUpperCase().slice(2, 8) + Math.random().toString(36).toUpperCase().slice(2, 6); }

export function createPortalAccess(params: Omit<PortalAccess, 'id' | 'accessCode' | 'isActive' | 'accessCount' | 'createdAt'>): PortalAccess {
  const access: PortalAccess = {
    ...params,
    id: genId(),
    accessCode: genCode(),
    isActive: true,
    accessCount: 0,
    createdAt: new Date().toISOString(),
  };
  const all = getAllAccess();
  all.push(access);
  localStorage.setItem(PORTAL_KEY, JSON.stringify(all));
  logAudit('create', 'portal_access', access.id, {});
  logger.info(`[PORTAL] Accès créé pour ${params.entityName}`);
  return access;
}

export function getAllAccess(): PortalAccess[] {
  try { return JSON.parse(localStorage.getItem(PORTAL_KEY) || '[]'); } catch { return []; }
}

export function getAccessByEntity(entityId: string): PortalAccess | undefined {
  return getAllAccess().find(a => a.entityId === entityId && a.isActive);
}

export function togglePortalAccess(id: string, active: boolean): boolean {
  const all = getAllAccess();
  const idx = all.findIndex(a => a.id === id);
  if (idx === -1) return false;
  all[idx].isActive = active;
  localStorage.setItem(PORTAL_KEY, JSON.stringify(all));
  return true;
}

export function deletePortalAccess(id: string): boolean {
  const all = getAllAccess();
  const filtered = all.filter(a => a.id !== id);
  if (filtered.length === all.length) return false;
  localStorage.setItem(PORTAL_KEY, JSON.stringify(filtered));
  return true;
}

// Portal login
export function portalLogin(email: string, accessCode: string): { success: boolean; session?: PortalSession; error?: string } {
  const access = getAllAccess().find(a => a.email.toLowerCase() === email.toLowerCase() && a.accessCode === accessCode);
  if (!access) return { success: false, error: 'Identifiants invalides' };
  if (!access.isActive) return { success: false, error: 'Accès désactivé' };
  if (access.expiresAt && new Date(access.expiresAt) < new Date()) return { success: false, error: 'Accès expiré' };

  access.accessCount++;
  access.lastAccess = new Date().toISOString();
  const all = getAllAccess();
  const idx = all.findIndex(a => a.id === access.id);
  if (idx >= 0) { all[idx] = access; localStorage.setItem(PORTAL_KEY, JSON.stringify(all)); }

  const session: PortalSession = {
    accessId: access.id, entityId: access.entityId, entityName: access.entityName,
    portalType: access.portalType, email: access.email, createdAt: new Date().toISOString(),
  };
  localStorage.setItem(PORTAL_SESSION_KEY, JSON.stringify(session));
  return { success: true, session };
}

export function portalLogout(): void {
  localStorage.removeItem(PORTAL_SESSION_KEY);
}

export function getPortalSession(): PortalSession | null {
  try { return JSON.parse(localStorage.getItem(PORTAL_SESSION_KEY) || 'null'); } catch { return null; }
}

// Portal data retrieval
export function getPortalInvoices(entityId: string, portalType: PortalType) {
  const invoices = localDatabase.getTable('invoices') as any[];
  if (portalType === 'client') return invoices.filter(i => i.client_id === entityId || i.client_name === entityId);
  return invoices.filter(i => i.supplier_id === entityId || i.supplier_name === entityId);
}

export function getPortalDocuments(entityId: string) {
  const docs = localDatabase.getTable('ged_documents') as any[] || [];
  return (docs as any[]).filter((d: any) => d.referenceId === entityId);
}

export function getPortalSummary(entityId: string, portalType: PortalType) {
  const invoices = getPortalInvoices(entityId, portalType);
  const totalHT = invoices.reduce((s: number, i: any) => s + (parseFloat(i.total_ht) || 0), 0);
  const totalTTC = invoices.reduce((s: number, i: any) => s + (parseFloat(i.total_ttc) || 0), 0);
  const pending = invoices.filter(i => i.status === 'impayée' || i.status === 'due' || i.status === 'en_attente').length;
  const paid = invoices.filter(i => i.status === 'payée' || i.status === 'paid').length;
  return { invoiceCount: invoices.length, totalHT, totalTTC, pending, paid };
}
