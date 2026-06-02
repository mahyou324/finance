import { logger } from './logger';

export interface TaxUpdatePayload {
  version: string;
  validFrom: string;
  authority: string;
  description: string;
  changes: {
    tva?: { standard?: number; reduced?: number };
    irg?: {
      threshold?: number;
      brackets?: Array<{ min: number; max: number; rate: number }>;
    };
    cnas?: { employee?: number; employer?: number };
    cacobatph?: number;
    tap?: number;
    ibs?: number;
  };
}

export interface UpdateResult {
  success: boolean;
  applied: string[];
  errors: string[];
  requiresRestart: boolean;
}

const UPDATE_HISTORY_KEY = 'forsa_finance_update_history';

export function parseUpdateFile(content: string): TaxUpdatePayload {
  try {
    const data = JSON.parse(content);

    if (!data.version || !data.validFrom || !data.authority) {
      throw new Error('Format de mise à jour invalide : champs obligatoires manquants');
    }

    if (!data.changes || Object.keys(data.changes).length === 0) {
      throw new Error('Aucun changement détecté dans le fichier de mise à jour');
    }

    if (data.changes.irg?.brackets) {
      for (const b of data.changes.irg.brackets) {
        if (b.min === undefined || b.max === undefined || b.rate === undefined) {
          throw new Error('Barème IRG invalide : chaque tranche doit avoir min, max et rate');
        }
      }
    }

    return data;
  } catch (error: any) {
    throw new Error(`Fichier de mise à jour invalide: ${error.message}`);
  }
}

export function applyTaxUpdate(update: TaxUpdatePayload): UpdateResult {
  const applied: string[] = [];
  const errors: string[] = [];

  try {
    const configKey = 'forsa_finance_tax_config';
    const existing = localStorage.getItem(configKey);
    const config = existing ? JSON.parse(existing) : {};

    config._lastUpdate = {
      version: update.version,
      appliedAt: new Date().toISOString(),
      validFrom: update.validFrom,
      authority: update.authority,
    };

    if (update.changes.tva?.standard !== undefined) {
      config.tva_standard = update.changes.tva.standard;
      applied.push(`TVA standard: ${(update.changes.tva.standard * 100).toFixed(0)}%`);
    }
    if (update.changes.tva?.reduced !== undefined) {
      config.tva_reduced = update.changes.tva.reduced;
      applied.push(`TVA réduite: ${(update.changes.tva.reduced * 100).toFixed(0)}%`);
    }
    if (update.changes.irg?.threshold !== undefined) {
      config.irg_threshold = update.changes.irg.threshold;
      applied.push(`Seuil IRG: ${update.changes.irg.threshold.toLocaleString()} DA`);
    }
    if (update.changes.irg?.brackets) {
      config.irg_brackets = update.changes.irg.brackets;
      applied.push(`Barème IRG: ${update.changes.irg.brackets.length} tranches mises à jour`);
    }
    if (update.changes.cnas?.employee !== undefined) {
      config.cnas_employee = update.changes.cnas.employee;
      applied.push(`CNAS employé: ${(update.changes.cnas.employee * 100).toFixed(0)}%`);
    }
    if (update.changes.cnas?.employer !== undefined) {
      config.cnas_employer = update.changes.cnas.employer;
      applied.push(`CNAS employeur: ${(update.changes.cnas.employer * 100).toFixed(0)}%`);
    }
    if (update.changes.cacobatph !== undefined) {
      config.cacobatph = update.changes.cacobatph;
      applied.push(`CACOBATPH: ${(update.changes.cacobatph * 100).toFixed(1)}%`);
    }
    if (update.changes.tap !== undefined) {
      config.tap = update.changes.tap;
      applied.push(`TAP: ${(update.changes.tap * 100).toFixed(1)}%`);
    }
    if (update.changes.ibs !== undefined) {
      config.ibs = update.changes.ibs;
      applied.push(`IBS: ${(update.changes.ibs * 100).toFixed(0)}%`);
    }

    localStorage.setItem(configKey, JSON.stringify(config));
    saveUpdateHistory(update);
    logger.info(`Tax update applied: ${applied.join(', ')}`);
  } catch (error: any) {
    errors.push(error.message);
    logger.error('Tax update failed', { error });
  }

  return {
    success: errors.length === 0,
    applied,
    errors,
    requiresRestart: applied.length > 0,
  };
}

export function getCurrentConfig(): Record<string, any> {
  const configKey = 'forsa_finance_tax_config';
  const existing = localStorage.getItem(configKey);
  return existing ? JSON.parse(existing) : {};
}

function saveUpdateHistory(update: TaxUpdatePayload): void {
  const history = getUpdateHistory();
  history.unshift({
    version: update.version,
    appliedAt: new Date().toISOString(),
    validFrom: update.validFrom,
    authority: update.authority,
    description: update.description,
    changes: Object.keys(update.changes).join(', '),
  });
  localStorage.setItem(UPDATE_HISTORY_KEY, JSON.stringify(history.slice(0, 20)));
}

export function getUpdateHistory(): Array<{
  version: string;
  appliedAt: string;
  validFrom: string;
  authority: string;
  description: string;
  changes: string;
}> {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(UPDATE_HISTORY_KEY);
  return data ? JSON.parse(data) : [];
}

export function validateUpdateFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const content = reader.result as string;
        parseUpdateFile(content);
        resolve(content);
      } catch (error: any) {
        reject(error.message);
      }
    };
    reader.onerror = () => reject('Impossible de lire le fichier');
    reader.readAsText(file);
  });
}

export function generateExampleUpdateFile(): TaxUpdatePayload {
  return {
    version: '2025.1',
    validFrom: '2025-01-01',
    authority: 'Direction Générale des Impôts (DGI)',
    description: 'Mise à jour des taux fiscaux 2025',
    changes: {
      tva: { standard: 0.19, reduced: 0.09 },
      irg: {
        threshold: 30000,
        brackets: [
          { min: 0, max: 30000, rate: 0 },
          { min: 30001, max: 120000, rate: 0.23 },
          { min: 120001, max: 240000, rate: 0.27 },
          { min: 240001, max: 480000, rate: 0.30 },
          { min: 480001, max: 960000, rate: 0.33 },
          { min: 960001, max: Infinity, rate: 0.35 },
        ],
      },
      cnas: { employee: 0.09, employer: 0.25 },
      cacobatph: 0.015,
      tap: 0.015,
      ibs: 0.26,
    },
  };
}
