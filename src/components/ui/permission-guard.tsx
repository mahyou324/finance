'use client';

import type { ReactNode } from 'react';
import { usePermission } from '@/lib/use-permission';
import type { Permission } from '@/lib/config';
import { ShieldAlert } from 'lucide-react';

interface PermissionGuardProps {
  permission: Permission;
  fallback?: ReactNode;
  children: ReactNode;
}

export function PermissionGuard({ permission, fallback, children }: PermissionGuardProps) {
  const { can } = usePermission();

  if (!can(permission)) {
    return fallback ? (
      <>{fallback}</>
    ) : (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <ShieldAlert className="h-12 w-12 mb-3 opacity-40" />
        <p className="text-sm font-medium">Accès restreint</p>
        <p className="text-xs mt-1">Vous n'avez pas les permissions nécessaires.</p>
      </div>
    );
  }

  return <>{children}</>;
}

interface EditGuardProps {
  editPermission: Permission;
  viewPermission?: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}

export function EditGuard({ editPermission, children, fallback }: EditGuardProps) {
  const { can } = usePermission();

  if (!can(editPermission)) {
    return fallback ? <>{fallback}</> : null;
  }

  return <>{children}</>;
}
