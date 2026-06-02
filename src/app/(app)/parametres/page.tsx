'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CompanyProfile } from "@/components/parametres/company-profile";
import { UsersTable } from "@/components/parametres/users-table";
import { Integrations } from "@/components/parametres/integrations";
import { AlgeriaSettings } from "@/components/parametres/algeria-settings";
import { PortalManager } from "./portal-manager";
import { SyncSettings } from "@/components/parametres/sync-settings";
import { CurrencySettings } from "@/components/parametres/currency-settings";
import { StorageManager } from "@/components/parametres/storage-manager";
import { NotificationSettings } from "@/components/parametres/notification-settings";
import { Building, Users, Puzzle, Settings2, Globe, Cloud, DollarSign, HardDrive, Bell } from "lucide-react";
import { useLanguage } from '@/lib/i18n/LanguageContext';

export default function ParametresPage() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold font-headline tracking-tight">{t('settings')}</h1>
      </div>
      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="flex w-full flex-wrap gap-1">
          <TabsTrigger value="profile">
            <Building className="mr-2 h-4 w-4" />
            Profil
            </TabsTrigger>
          <TabsTrigger value="users">
            <Users className="mr-2 h-4 w-4" />
            Utilisateurs
            </TabsTrigger>
          <TabsTrigger value="algeria">
            <Settings2 className="mr-2 h-4 w-4" />
            Algérie
            </TabsTrigger>
          <TabsTrigger value="integrations">
            <Puzzle className="mr-2 h-4 w-4" />
            Intégrations
            </TabsTrigger>
          <TabsTrigger value="portal">
            <Globe className="mr-2 h-4 w-4" />
            Portail
            </TabsTrigger>
          <TabsTrigger value="sync">
            <Cloud className="mr-2 h-4 w-4" />
            Sync
            </TabsTrigger>
          <TabsTrigger value="currency">
            <DollarSign className="mr-2 h-4 w-4" />
            Devises
            </TabsTrigger>
          <TabsTrigger value="storage">
            <HardDrive className="mr-2 h-4 w-4" />
            Stockage
            </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="mr-2 h-4 w-4" />
            Notifications
            </TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <CompanyProfile />
        </TabsContent>
        <TabsContent value="users">
          <UsersTable />
        </TabsContent>
        <TabsContent value="algeria">
          <AlgeriaSettings />
        </TabsContent>
        <TabsContent value="integrations">
          <Integrations />
        </TabsContent>
        <TabsContent value="portal">
          <PortalManager />
        </TabsContent>
        <TabsContent value="sync">
          <SyncSettings />
        </TabsContent>
        <TabsContent value="currency">
          <CurrencySettings />
        </TabsContent>
        <TabsContent value="storage">
          <StorageManager />
        </TabsContent>
        <TabsContent value="notifications">
          <NotificationSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}
