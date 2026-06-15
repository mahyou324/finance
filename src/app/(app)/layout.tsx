'use client';

import type { ReactNode } from 'react';
import { useEffect, useState, lazy, Suspense } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { SidebarProvider, Sidebar, SidebarInset } from '@/components/ui/sidebar';
import { SidebarNav } from '@/components/layout/sidebar-nav';
import { Header } from '@/components/layout/header';
import { LanguageProvider } from '@/lib/i18n/LanguageContext';
import { useAuth } from '@/components/providers/auth-provider';
import { Loader2, ShieldAlert } from 'lucide-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { installNotificationHooks } from '@/lib/notification-hooks';
import { getRequiredPermission } from '@/lib/rbac';
import { usePermission } from '@/lib/use-permission';
import { setToastFn, installGlobalErrorHandler } from '@/lib/error-handler';
import { useToast } from '@/hooks/use-toast';
import { isFirstRun } from '@/lib/entreprise-config';
import { EntrepriseSetupWizard } from '@/components/parametres/entreprise-setup-wizard';

const AIFloatingAssistant = lazy(() => import('@/components/ai/ai-floating-assistant').then(m => ({ default: m.AIFloatingAssistant })));

function AuthGuard({ children }: { children: ReactNode }) {
  const { isAuthenticated, isFirstRun, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      router.replace(isFirstRun ? '/auth/register' : '/auth/login');
    }
  }, [isAuthenticated, isFirstRun, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground animate-pulse">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return <>{children}</>;
}

function PermissionRouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { can, user } = usePermission();

  const required = getRequiredPermission(pathname);

  if (required && !can(required) && user?.role !== 'super_admin' && user?.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
        <ShieldAlert className="h-16 w-16 mb-4 opacity-20" />
        <h2 className="text-lg font-semibold">Accès refusé</h2>
        <p className="text-sm mt-1">Vous n'avez pas la permission d'accéder à cette page.</p>
      </div>
    );
  }

  return <>{children}</>;
}

function ErrorHandlerInit() {
  const { toast } = useToast();
  useEffect(() => {
    setToastFn((opts) => toast(opts));
    installGlobalErrorHandler();
  }, [toast]);
  return null;
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [showSetup, setShowSetup] = useState(false);
  useEffect(() => { installNotificationHooks(); }, []);

  useEffect(() => {
    if (isAuthenticated && isFirstRun()) {
      setShowSetup(true);
    }
  }, [isAuthenticated]);

  if (showSetup) {
    return (
      <LanguageProvider>
        <EntrepriseSetupWizard onComplete={() => setShowSetup(false)} />
      </LanguageProvider>
    );
  }

  return (
    <LanguageProvider>
      <AuthGuard>
        <ErrorHandlerInit />
        <ErrorBoundary context="app">
          <SidebarProvider>
            <Sidebar collapsible="icon" className="border-r border-border/10 no-print">
              <SidebarNav
                permissions={user?.permissions}
                isAdmin={user?.role === 'super_admin' || user?.role === 'admin'}
              />
            </Sidebar>
            <SidebarInset className="bg-gradient-to-br from-background via-background to-muted/30">
              <div className="flex flex-col min-h-screen safe-top">
                <div className="no-print"><Header /></div>
                <main className="flex-1 p-4 sm:p-6 lg:p-8 pt-4 safe-bottom animate-fade print:p-0 print:pt-0">
                  <ErrorBoundary context="page">
                    <PermissionRouteGuard>
                      {children}
                    </PermissionRouteGuard>
                  </ErrorBoundary>
                </main>
              </div>
            </SidebarInset>
          </SidebarProvider>
          <div className="no-print"><Suspense fallback={null}>
            <AIFloatingAssistant />
          </Suspense></div>
        </ErrorBoundary>
      </AuthGuard>
    </LanguageProvider>
  );
}
