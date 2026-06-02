'use client';

import { useState, useEffect } from 'react';
import { Monitor } from 'lucide-react';

export function ElectronBadge() {
  const [electronInfo, setElectronInfo] = useState<{ platform: string; version: string } | null>(null);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;
    setElectronInfo({ platform: api.platform, version: api.versions?.electron || '' });
  }, []);

  if (!electronInfo) return null;

  return (
    <div className="fixed bottom-2 left-2 z-50 flex items-center gap-1.5 px-2 py-1 rounded-md bg-primary/5 text-[10px] text-muted-foreground border border-border/30">
      <Monitor className="h-3 w-3" />
      <span>Electron {electronInfo.version}</span>
      <span className="opacity-50">·</span>
      <span className="capitalize">{electronInfo.platform}</span>
    </div>
  );
}
