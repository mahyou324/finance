'use client';

import { useCallback } from 'react';
import { useAuth } from '@/components/providers/auth-provider';
import type { Permission, UserRole } from '@/lib/config';
import { PERMISSIONS } from '@/lib/config';

export function usePermission() {
  const { user } = useAuth();

  const can = useCallback((permission: Permission): boolean => {
    if (!user) return false;
    if (user.role === 'super_admin' || user.role === 'admin') return true;
    return user.permissions.includes(permission);
  }, [user]);

  const isRole = useCallback((role: UserRole): boolean => {
    if (!user) return false;
    return user.role === role;
  }, [user]);

  const isAnyRole = useCallback((roles: UserRole[]): boolean => {
    if (!user) return false;
    return roles.includes(user.role);
  }, [user]);

  const canView = {
    dashboard: can(PERMISSIONS.VIEW_DASHBOARD),
    accounting: can(PERMISSIONS.VIEW_ACCOUNTING),
    treasury: can(PERMISSIONS.VIEW_TREASURY),
    invoicing: can(PERMISSIONS.VIEW_INVOICING),
    hr: can(PERMISSIONS.VIEW_HR),
    payroll: can(PERMISSIONS.VIEW_PAYROLL),
    stock: can(PERMISSIONS.VIEW_STOCK),
    clients: can(PERMISSIONS.VIEW_CLIENTS),
    suppliers: can(PERMISSIONS.VIEW_SUPPLIERS),
    tax: can(PERMISSIONS.VIEW_TAX),
    settings: can(PERMISSIONS.VIEW_SETTINGS),
    ai: can(PERMISSIONS.USE_AI_ANALYSIS),
  };

  const canEdit = {
    accounting: can(PERMISSIONS.EDIT_ACCOUNTING),
    treasury: can(PERMISSIONS.EDIT_TREASURY),
    invoicing: can(PERMISSIONS.EDIT_INVOICING),
    hr: can(PERMISSIONS.EDIT_HR),
    payroll: can(PERMISSIONS.EDIT_PAYROLL),
    stock: can(PERMISSIONS.EDIT_STOCK),
    clients: can(PERMISSIONS.EDIT_CLIENTS),
    suppliers: can(PERMISSIONS.EDIT_SUPPLIERS),
    tax: can(PERMISSIONS.EDIT_TAX),
    settings: can(PERMISSIONS.EDIT_SETTINGS),
    users: can(PERMISSIONS.MANAGE_USERS),
  };

  return { can, isRole, isAnyRole, canView, canEdit, user };
}

export function usePagePermission(requiredView: Permission, requiredEdit?: Permission) {
  const { can, canView, canEdit } = usePermission();
  return {
    canView: can(requiredView),
    canEdit: requiredEdit ? can(requiredEdit) : can(requiredView),
    restricted: !can(requiredView),
  };
}
