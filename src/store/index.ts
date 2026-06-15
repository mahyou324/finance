import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AppNotification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  category: string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface UIState {
  sidebarOpen: boolean;
  darkMode: boolean;
  breadcrumbs: BreadcrumbItem[];
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setDarkMode: (dark: boolean) => void;
  setBreadcrumbs: (items: BreadcrumbItem[]) => void;
}

export interface NotificationState {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (notification: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
  removeNotification: (id: string) => void;
}

export interface AppState {
  currentModule: string | null;
  loading: boolean;
  lastSync: string | null;
  setCurrentModule: (module: string | null) => void;
  setLoading: (loading: boolean) => void;
  setLastSync: (date: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      darkMode: true,
      breadcrumbs: [],
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setDarkMode: (dark) => set({ darkMode: dark }),
      setBreadcrumbs: (items) => set({ breadcrumbs: items }),
    }),
    { name: 'forsa_ui_store' }
  )
);

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: [],
      unreadCount: 0,
      addNotification: (notification) =>
        set((state) => {
          const newNotif: AppNotification = {
            ...notification,
            id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            timestamp: new Date().toISOString(),
            read: false,
          };
          const notifications = [newNotif, ...state.notifications].slice(0, 100);
          return {
            notifications,
            unreadCount: notifications.filter((n) => !n.read).length,
          };
        }),
      markAsRead: (id) =>
        set((state) => {
          const notifications = state.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
          );
          return {
            notifications,
            unreadCount: notifications.filter((n) => !n.read).length,
          };
        }),
      markAllAsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
          unreadCount: 0,
        })),
      clearNotifications: () => set({ notifications: [], unreadCount: 0 }),
      removeNotification: (id) =>
        set((state) => {
          const notifications = state.notifications.filter((n) => n.id !== id);
          return {
            notifications,
            unreadCount: notifications.filter((n) => !n.read).length,
          };
        }),
    }),
    { name: 'forsa_notification_store' }
  )
);

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      currentModule: null,
      loading: false,
      lastSync: null,
      setCurrentModule: (module) => set({ currentModule: module }),
      setLoading: (loading) => set({ loading }),
      setLastSync: (date) => set({ lastSync: date }),
    }),
    { name: 'forsa_app_store' }
  )
);
