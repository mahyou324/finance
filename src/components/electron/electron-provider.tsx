'use client';

import { useEffect, createContext, useContext, type ReactNode } from 'react';
import { isElectron, initElectronListeners } from '@/lib/electron-api';
import { useToast } from '@/hooks/use-toast';

interface ElectronContextValue {
  isElectron: boolean;
}

const ElectronContext = createContext<ElectronContextValue>({ isElectron: false });

export function useElectronContext() {
  return useContext(ElectronContext);
}

export function ElectronProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const runningInElectron = isElectron();

  useEffect(() => {
    if (!runningInElectron) return;

    const cleanup = initElectronListeners({
      new: () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', ctrlKey: true }));
      },
      open: () => {
        toast({ title: 'Ouvrir', description: 'Utilise Import/Export depuis le menu' });
      },
      save: () => {
        window.dispatchEvent(new CustomEvent('forsa-electron-save'));
      },
      'export-pdf': () => {
        window.dispatchEvent(new CustomEvent('forsa-electron-export-pdf'));
      },
      'export-excel': () => {
        window.dispatchEvent(new CustomEvent('forsa-electron-export-excel'));
      },
    });

    return cleanup;
  }, [runningInElectron, toast]);

  useEffect(() => {
    if (!runningInElectron) return;
  }, [runningInElectron]);

  return (
    <ElectronContext.Provider value={{ isElectron: runningInElectron }}>
      {children}
    </ElectronContext.Provider>
  );
}
