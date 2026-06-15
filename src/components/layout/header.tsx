'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { NotificationBell } from '@/components/layout/notification-bell';
import { Globe, User, Settings, LogOut, Loader2, Check, ChevronRight } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/lib/i18n/LanguageContext';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard', '/crm': 'CRM', '/clients': 'Clients', '/ressources-humaines': 'RH',
  '/paie': 'Paie', '/conges': 'Congés', '/calendrier': 'Calendrier', '/facturation': 'Facturation',
  '/devis': 'Devis', '/notes-de-frais': 'Notes de frais', '/comptabilite': 'Comptabilité',
  '/fiscalite': 'Fiscalité', '/tresorerie': 'Trésorerie', '/achats': 'Achats',
  '/fournisseurs': 'Fournisseurs', '/stock': 'Stock', '/production': 'Production',
  '/projets': 'Projets', '/workflow': 'Workflow', '/messagerie': 'Messagerie',
  '/analyse': 'Analyse IA', '/ai-status': 'Statut IA', '/anti-fraude': 'Anti-Fraude',
  '/automatisation': 'Automatisation', '/securite': 'Sécurité', '/api-management': 'API',
  '/ged': 'GED', '/parametres': 'Paramètres', '/mises-a-jour': 'Mises à jour',
  '/portal': 'Portail', '/offline': 'Hors-ligne', '/kanban': 'Kanban', '/tiers': 'Tiers',
};

export function Header() {
  const { user, signOut } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  const handleSignOut = async () => {
    setIsLoggingOut(true);
    try { await signOut(); router.push('/auth/login'); toast({ title: 'Déconnexion réussie' }); }
    catch { toast({ variant: 'destructive', title: 'Erreur de déconnexion' }); }
    finally { setIsLoggingOut(false); }
  };

  const initials = user ? `${(user.first_name || '')[0]}${(user.last_name || '')[0]}`.toUpperCase() || 'U' : 'U';
  const pageTitle = PAGE_TITLES[pathname] || 'Forsa';

  return (
    <header className="sticky top-0 z-10 glass-header h-14 flex items-center gap-3 px-4 md:px-6">
      <SidebarTrigger className="-ml-1 h-8 w-8 text-muted-foreground hover:text-foreground" />
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/60 min-w-0 flex-1">
        <span className="hidden sm:inline font-medium text-muted-foreground/40">Forsa</span>
        <ChevronRight className="hidden sm:block h-3 w-3 text-muted-foreground/20" />
        <span className="font-semibold text-foreground/80 truncate">{pageTitle}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <NotificationBell />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
              <Globe className="h-4 w-4" /><span className="sr-only">Langue</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[130px]">
            <DropdownMenuItem onClick={() => setLanguage('fr')} className="text-xs flex justify-between">
              Français {language === 'fr' && <Check className="h-3.5 w-3.5" />}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLanguage('ar')} className="text-xs flex justify-between">
              العربية {language === 'ar' && <Check className="h-3.5 w-3.5" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-8 w-8 rounded-full p-0">
              <Avatar className="h-8 w-8"><AvatarImage src={user?.avatar_url} /><AvatarFallback className="text-[11px] font-medium bg-primary/10 text-primary">{initials}</AvatarFallback></Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="font-normal p-3">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium leading-none">{user ? `${user.first_name} ${user.last_name}` : 'Utilisateur'}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
                {user?.role && <Badge variant="outline" className="w-fit mt-1 text-[10px] h-5">{user.role}</Badge>}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push('/profile')} className="text-xs"><User className="mr-2 h-3.5 w-3.5" />Profil</DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/parametres')} className="text-xs"><Settings className="mr-2 h-3.5 w-3.5" />Paramètres</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} disabled={isLoggingOut} className="text-xs text-destructive focus:text-destructive">
              {isLoggingOut ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <LogOut className="mr-2 h-3.5 w-3.5" />}Déconnexion
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
