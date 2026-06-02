'use client';

import { useState, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { SidebarHeader, SidebarContent, SidebarFooter } from '@/components/ui/sidebar';
import { Input } from '@/components/ui/input';
import { filterNavSections, NAV_SECTIONS } from '@/lib/rbac';
import type { Permission } from '@/lib/config';
import {
  LayoutDashboard, TrendingUp, Users, Calculator, ReceiptText, FileText, ShoppingCart, Boxes, Wrench,
  Briefcase, GitBranch, FolderOpen, ShieldAlert, KeyRound, Zap, ScanSearch, Bot, FileDigit, Landmark,
  ArrowLeftRight, Shield, Settings, RefreshCw, HelpCircle, Contact, Umbrella, Receipt, Calendar,
  MessageCircle, Search, ChevronDown, ChevronRight, Building2, HardDrive, Globe, Store, Upload, Mail,
  CalendarCheck, BookOpen, Wallet, PieChart, Package, Truck, Factory,
  MessageSquare, Brain, BarChart3, Key, UserCircle, Cpu, User,
} from 'lucide-react';

const ICON_MAP: Record<string, any> = {
  LayoutDashboard, Calendar, TrendingUp, Users, Building2, FileText, Receipt, ShoppingCart,
  Calculator, CalendarCheck, ReceiptText, BookOpen, Landmark, Wallet, PieChart,
  Package, Truck, Store, Factory, Briefcase, GitBranch, MessageSquare, Brain, BarChart3,
  Shield, Key, FolderOpen, Mail, Upload, Settings, UserCircle, RefreshCw, Globe,
  ShieldAlert, Zap, Cpu, Search, ChevronDown, ChevronRight, HardDrive, Bot, ScanSearch,
};

const ForsaLogo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6 text-primary shrink-0" aria-hidden="true">
    <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" />
  </svg>
);

type NavItem = { href: string; label: string; icon: any; badge?: number };

function NavItem({ item, pathname, compact }: { item: NavItem; pathname: string; compact?: boolean }) {
  const isActive = pathname === item.href || pathname.startsWith(item.href + '/') || (item.href !== '/dashboard' && pathname.startsWith(item.href));
  return (
    <Link href={item.href} aria-label={item.label}
      className={`sidebar-item group ${isActive ? 'active' : ''} ${compact ? 'justify-center px-0' : ''}`}>
      <item.icon className="h-4 w-4 shrink-0" />
      {!compact && <span className="flex-1 truncate">{item.label}</span>}
      {!compact && item.badge !== undefined && <span className="sidebar-badge">{item.badge}</span>}
    </Link>
  );
}

function NavSection({ section, pathname, search, compact }: { section: { label: string; items: NavItem[] }; pathname: string; search?: string; compact?: boolean }) {
  const [collapsed, setCollapsed] = useState(false);
  const filtered = section.items.filter(i => !search || i.label.toLowerCase().includes(search) || section.label.toLowerCase().includes(search));

  if (compact) return (
    <div className="space-y-0.5 mb-1">
      {filtered.map(item => <NavItem key={item.href} item={item} pathname={pathname} compact />)}
    </div>
  );

  if (filtered.length === 0 && search) return null;
  return (
    <div className="mb-0.5">
      {section.label && (
        <button onClick={() => setCollapsed(!collapsed)}
          className="sidebar-section-title w-full" aria-expanded={!collapsed}>
          <span className="flex-1 text-left">{section.label}</span>
          {collapsed ? <ChevronRight className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
        </button>
      )}
      {!collapsed && <div className="space-y-0.5">{filtered.map(item => <NavItem key={item.href} item={item} pathname={pathname} />)}</div>}
    </div>
  );
}

export function SidebarNav({ compactMode = false, permissions, isAdmin }: { compactMode?: boolean; permissions?: string[]; isAdmin?: boolean }) {
  const pathname = usePathname();
  const [search, setSearch] = useState('');

  const s = search.toLowerCase();

  const sections = useMemo(() => {
    if (!permissions) return NAV_SECTIONS.map(sec => ({
      ...sec,
      items: sec.items.map(item => ({ ...item, icon: ICON_MAP[item.icon] || LayoutDashboard }) as NavItem),
    }));
    const filtered = filterNavSections(NAV_SECTIONS, permissions as Permission[], isAdmin ?? false);
    return filtered.map(sec => ({
      ...sec,
      items: sec.items.map(item => ({ ...item, icon: ICON_MAP[item.icon] || LayoutDashboard }) as NavItem),
    }));
  }, [permissions, isAdmin]);

  return (
    <>
      <SidebarHeader className={`${compactMode ? 'p-3' : 'p-3 pt-3.5'}`}>
        {!compactMode && (
          <>
            <div className="flex items-center gap-2.5 mb-3">
              <ForsaLogo />
              <div className="flex-1 min-w-0">
                <span className="text-sm font-bold font-headline text-sidebar-foreground block leading-tight truncate">Forsa</span>
                <span className="text-[9px] text-sidebar-foreground/35 font-medium">ERP Algérie</span>
              </div>
            </div>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-sidebar-foreground/30" />
              <Input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher..."
                className="sidebar-search" aria-label="Rechercher dans la navigation" />
            </div>
          </>
        )}
        {compactMode && <div className="flex justify-center"><ForsaLogo /></div>}
      </SidebarHeader>

      <SidebarContent className={`overflow-y-auto scrollbar-hide ${compactMode ? 'px-1.5 py-1' : 'px-2 py-1'}`}>
        {sections.map(section => compactMode ? (
          <div key={section.label} className="space-y-0.5 mb-1">
            {section.items.filter(i => !s || i.label.toLowerCase().includes(s)).map(item =>
              <NavItem key={item.href} item={item} pathname={pathname} compact />
            )}
          </div>
        ) : (
          <NavSection key={section.label} section={section} pathname={pathname} search={s} />
        ))}
      </SidebarContent>

      <SidebarFooter className={`border-t border-sidebar-border/40 ${compactMode ? 'p-1.5' : 'p-2'}`}>
        {!compactMode && (
          <Link href="#" className="sidebar-item text-sidebar-foreground/40 hover:text-sidebar-foreground/70" aria-label="Aide et support">
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="text-[11px]">Aide & Support</span>
          </Link>
        )}
      </SidebarFooter>
    </>
  );
}
