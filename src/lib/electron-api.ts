export interface ElectronAPI {
  showSaveDialog: () => Promise<{ canceled: boolean; filePath?: string }>;
  showOpenDialog: () => Promise<{ canceled: boolean; filePaths?: string[] }>;
  onMenuNew: (callback: () => void) => void;
  onMenuOpen: (callback: () => void) => void;
  onMenuSave: (callback: () => void) => void;
  onMenuExportPdf: (callback: () => void) => void;
  onMenuExportExcel: (callback: () => void) => void;
  onWindowMaximized: (callback: () => void) => void;
  onWindowUnmaximized: (callback: () => void) => void;
  removeAllListeners: (channel: string) => void;
  platform: NodeJS.Platform;
  versions: { node: string; chrome: string; electron: string };
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export function isElectron(): boolean {
  return typeof window !== 'undefined' && !!window.electronAPI;
}

export function getElectronPlatform(): NodeJS.Platform | null {
  return window.electronAPI?.platform || null;
}

export function isMacOS(): boolean {
  return getElectronPlatform() === 'darwin';
}

export function isWindows(): boolean {
  return getElectronPlatform() === 'win32';
}

export function isLinux(): boolean {
  return getElectronPlatform() === 'linux';
}

export type ElectronMenuAction = 'new' | 'open' | 'save' | 'export-pdf' | 'export-excel';

export function initElectronListeners(handlers: Record<ElectronMenuAction, () => void>): () => void {
  const api = window.electronAPI;
  if (!api) return () => {};

  const menuHandlers: Record<string, () => void> = {
    'menu-new': handlers.new,
    'menu-open': handlers.open,
    'menu-save': handlers.save,
    'menu-export-pdf': handlers['export-pdf'],
    'menu-export-excel': handlers['export-excel'],
  };

  const cleanups: (() => void)[] = [];

  for (const [channel, handler] of Object.entries(menuHandlers)) {
    api.removeAllListeners(channel);
    if (channel === 'menu-new') api.onMenuNew(handler);
    else if (channel === 'menu-open') api.onMenuOpen(handler);
    else if (channel === 'menu-save') api.onMenuSave(handler);
    else if (channel === 'menu-export-pdf') api.onMenuExportPdf(handler);
    else if (channel === 'menu-export-excel') api.onMenuExportExcel(handler);
    cleanups.push(() => api.removeAllListeners(channel));
  }

  return () => cleanups.forEach(fn => fn());
}

import { useState, useEffect } from 'react';

export interface ElectronState {
  isElectron: boolean;
  platform: NodeJS.Platform | null;
  isMaximized: boolean;
}

export function useElectron(): ElectronState {
  const [state, setState] = useState<ElectronState>({
    isElectron: isElectron(),
    platform: getElectronPlatform(),
    isMaximized: false,
  });

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;

    api.onWindowMaximized(() => setState(s => ({ ...s, isMaximized: true })));
    api.onWindowUnmaximized(() => setState(s => ({ ...s, isMaximized: false })));

    return () => {
      api.removeAllListeners('window-maximized');
      api.removeAllListeners('window-unmaximized');
    };
  }, []);

  return state;
}
