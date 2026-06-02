import { Request, Response, NextFunction } from 'express';
import { verifyToken } from './auth';

const TENANT_TABLES = new Set([
  'employees', 'products', 'clients', 'suppliers', 'invoices',
  'payslips', 'stock_movements', 'journal_entries', 'chart_of_accounts',
  'bank_accounts', 'uploads', 'audit_logs', 'companies',
]);

// Attach company_id to req from JWT, or skip if no auth
export function optionalTenant(req: Request, _res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    try {
      const decoded = verifyToken(auth.slice(7));
      (req as any).user = decoded;
    } catch {
      // ignore — request proceeds without tenant scope
    }
  }
  next();
}

// Require valid JWT + company_id
export function requireTenant(req: Request, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Authentification requise' });
    return;
  }
  try {
    const decoded = verifyToken(auth.slice(7));
    (req as any).user = decoded;
    if (!decoded.companyId) {
      res.status(403).json({ success: false, error: 'Aucun abonnement trouvé' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Token invalide ou expiré' });
  }
}

// Build WHERE clause for tenant isolation
export function tenantWhere(table: string, user: { companyId?: string } | undefined, alias?: string): { clause: string; params: any[] } {
  if (!user?.companyId || !TENANT_TABLES.has(table)) {
    return { clause: '', params: [] };
  }
  const prefix = alias ? `${alias}.` : '';
  return { clause: `${prefix}company_id = ?`, params: [user.companyId] };
}

export { TENANT_TABLES };
