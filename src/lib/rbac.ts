import { PERMISSIONS } from './config';
import type { Permission } from './config';

export const ROUTE_PERMISSIONS: Record<string, Permission> = {
  '/dashboard': PERMISSIONS.VIEW_DASHBOARD,
  '/ressources-humaines': PERMISSIONS.VIEW_HR,
  '/paie': PERMISSIONS.VIEW_PAYROLL,
  '/conges': PERMISSIONS.VIEW_HR,
  '/facturation': PERMISSIONS.VIEW_INVOICING,
  '/devis': PERMISSIONS.VIEW_INVOICING,
  '/clients': PERMISSIONS.VIEW_CLIENTS,
  '/crm': PERMISSIONS.VIEW_CLIENTS,
  '/comptabilite': PERMISSIONS.VIEW_ACCOUNTING,
  '/fiscalite': PERMISSIONS.VIEW_TAX,
  '/tresorerie': PERMISSIONS.VIEW_TREASURY,
  '/budget': PERMISSIONS.VIEW_ACCOUNTING,
  '/stock': PERMISSIONS.VIEW_STOCK,
  '/achats': PERMISSIONS.VIEW_SUPPLIERS,
  '/fournisseurs': PERMISSIONS.VIEW_SUPPLIERS,
  '/production': PERMISSIONS.VIEW_STOCK,
  '/projets': PERMISSIONS.VIEW_DASHBOARD,
  '/ged': PERMISSIONS.VIEW_DASHBOARD,
  '/email': PERMISSIONS.VIEW_DASHBOARD,
  '/messagerie': PERMISSIONS.VIEW_DASHBOARD,
  '/analyse': PERMISSIONS.USE_AI_ANALYSIS,
  '/analyse/bi': PERMISSIONS.USE_AI_ANALYSIS,
  '/anti-fraude': PERMISSIONS.VIEW_SECURITY,
  '/securite': PERMISSIONS.VIEW_SECURITY,
  '/api-management': PERMISSIONS.MANAGE_API_KEYS,
  '/parametres': PERMISSIONS.VIEW_SETTINGS,
  '/workflow': PERMISSIONS.VIEW_DASHBOARD,
  '/automatisation': PERMISSIONS.VIEW_SETTINGS,
  '/pos': PERMISSIONS.VIEW_INVOICING,
  '/notes-de-frais': PERMISSIONS.VIEW_HR,
  '/calendrier': PERMISSIONS.VIEW_DASHBOARD,
  '/import-export': PERMISSIONS.VIEW_SETTINGS,
  '/ai-status': PERMISSIONS.USE_AI_ANALYSIS,
  '/mises-a-jour': PERMISSIONS.VIEW_SETTINGS,
  '/profile': PERMISSIONS.VIEW_DASHBOARD,
  '/portal': PERMISSIONS.VIEW_DASHBOARD,
  '/kanban': PERMISSIONS.VIEW_DASHBOARD,
  '/tiers': PERMISSIONS.VIEW_CLIENTS,
};

export function getRequiredPermission(path: string): Permission | null {
  const normalized = path.endsWith('/') && path !== '/' ? path.slice(0, -1) : path;
  return ROUTE_PERMISSIONS[normalized] || null;
}

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  permission?: Permission;
  badge?: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
  hidden?: boolean;
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Général',
    items: [
      { label: 'Tableau de bord', href: '/dashboard', icon: 'LayoutDashboard', permission: PERMISSIONS.VIEW_DASHBOARD },
      { label: 'Calendrier', href: '/calendrier', icon: 'Calendar' },
    ],
  },
  {
    label: 'CRM & Ventes',
    items: [
      { label: 'Pipeline CRM', href: '/crm', icon: 'Users', permission: PERMISSIONS.VIEW_CLIENTS },
      { label: 'Clients', href: '/clients', icon: 'Building2', permission: PERMISSIONS.VIEW_CLIENTS },
      { label: 'Devis', href: '/devis', icon: 'FileText', permission: PERMISSIONS.VIEW_INVOICING },
      { label: 'Facturation', href: '/facturation', icon: 'Receipt', permission: PERMISSIONS.VIEW_INVOICING },
      { label: 'Point de vente', href: '/pos', icon: 'ShoppingCart', permission: PERMISSIONS.VIEW_INVOICING },
    ],
  },
  {
    label: 'RH & Paie',
    items: [
      { label: 'Ressources Humaines', href: '/ressources-humaines', icon: 'Users', permission: PERMISSIONS.VIEW_HR },
      { label: 'Gestion de la paie', href: '/paie', icon: 'Calculator', permission: PERMISSIONS.VIEW_PAYROLL },
      { label: 'Congés', href: '/conges', icon: 'CalendarCheck', permission: PERMISSIONS.VIEW_HR },
      { label: 'Notes de frais', href: '/notes-de-frais', icon: 'ReceiptText', permission: PERMISSIONS.VIEW_HR },
    ],
  },
  {
    label: 'Finance & Compta',
    items: [
      { label: 'Comptabilité', href: '/comptabilite', icon: 'BookOpen', permission: PERMISSIONS.VIEW_ACCOUNTING },
      { label: 'Fiscalité', href: '/fiscalite', icon: 'Landmark', permission: PERMISSIONS.VIEW_TAX },
      { label: 'Trésorerie', href: '/tresorerie', icon: 'Wallet', permission: PERMISSIONS.VIEW_TREASURY },
      { label: 'Budget', href: '/budget', icon: 'PieChart', permission: PERMISSIONS.VIEW_ACCOUNTING },
    ],
  },
  {
    label: 'Achats & Stock',
    items: [
      { label: 'Stock', href: '/stock', icon: 'Package', permission: PERMISSIONS.VIEW_STOCK },
      { label: 'Achats', href: '/achats', icon: 'Truck', permission: PERMISSIONS.VIEW_SUPPLIERS },
      { label: 'Fournisseurs', href: '/fournisseurs', icon: 'Store', permission: PERMISSIONS.VIEW_SUPPLIERS },
      { label: 'Production', href: '/production', icon: 'Factory', permission: PERMISSIONS.VIEW_STOCK },
    ],
  },
  {
    label: 'Projets & Workflow',
    items: [
      { label: 'Projets', href: '/projets', icon: 'Briefcase' },
      { label: 'Workflow', href: '/workflow', icon: 'GitBranch' },
      { label: 'Messagerie', href: '/messagerie', icon: 'MessageSquare' },
    ],
  },
  {
    label: 'IA & Automatisation',
    items: [
      { label: 'Forza AI', href: '/dashboard?tab=forza-ai', icon: 'Brain', permission: PERMISSIONS.USE_AI_ANALYSIS },
      { label: 'Analyse IA', href: '/analyse', icon: 'Bot', permission: PERMISSIONS.USE_AI_ANALYSIS },
      { label: 'BI / Rapports', href: '/analyse/bi', icon: 'BarChart3', permission: PERMISSIONS.USE_AI_ANALYSIS },
      { label: 'Anti-Fraude', href: '/anti-fraude', icon: 'Shield', permission: PERMISSIONS.VIEW_SECURITY },
      { label: 'Automatisation', href: '/automatisation', icon: 'Zap', permission: PERMISSIONS.VIEW_SETTINGS },
      { label: 'Statut IA', href: '/ai-status', icon: 'Cpu', permission: PERMISSIONS.USE_AI_ANALYSIS },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Sécurité & Audit', href: '/securite', icon: 'ShieldAlert', permission: PERMISSIONS.VIEW_SECURITY },
      { label: 'API Management', href: '/api-management', icon: 'Key', permission: PERMISSIONS.MANAGE_API_KEYS },
      { label: 'GED', href: '/ged', icon: 'FolderOpen' },
      { label: 'Email', href: '/email', icon: 'Mail' },
      { label: 'Import/Export', href: '/import-export', icon: 'Upload', permission: PERMISSIONS.VIEW_SETTINGS },
      { label: 'Paramètres', href: '/parametres', icon: 'Settings', permission: PERMISSIONS.VIEW_SETTINGS },
    ],
  },
  {
    label: 'Autres',
    items: [
      { label: 'Profil', href: '/profile', icon: 'UserCircle' },
      { label: 'Mises à jour', href: '/mises-a-jour', icon: 'RefreshCw', permission: PERMISSIONS.VIEW_SETTINGS },
      { label: 'Portail Externe', href: '/portal', icon: 'Globe' },
    ],
  },
];

export function filterNavSections(
  sections: NavSection[],
  userPermissions: Permission[],
  isAdmin: boolean
): NavSection[] {
  return sections
    .map(section => ({
      ...section,
      items: section.items.filter(item =>
        !item.permission || isAdmin || userPermissions.includes(item.permission)
      ),
    }))
    .filter(section => section.items.length > 0);
}
