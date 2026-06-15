import { localDatabase } from './database';
import { TABLES } from './config';
import { loadEntrepriseConfig } from './entreprise-config';
import { logger } from './logger';

export interface TAPInput {
  year: number;
  month: number;
}

export interface TAPResult {
  companyInfo: {
    name: string; nif: string; rc: string; address: string; activity: string;
  };
  period: string;
  chiffreAffaires: number;
  abattement: number;
  baseImposable: number;
  tauxTAP: number;
  tapDue: number;
  penalite: number;
  totalAPayer: number;
  echeance: string;
  details: {
    invoices: Array<{ ref: string; client: string; ht: number }>;
  };
}

export function calculateTAP(input: TAPInput): TAPResult {
  try {
    const config = loadEntrepriseConfig();
    const companies = localDatabase.getTable(TABLES.COMPANIES);
    const company = companies[0] || {};

    const startDate = new Date(input.year, input.month - 1, 1);
    const endDate = new Date(input.year, input.month, 0);

    const tauxTAP = config?.configFiscale?.tap?.taux || 0.015;

    const allInvoices = localDatabase.getTable(TABLES.INVOICES);
    const monthInvoices = allInvoices.filter((inv: any) => {
      try {
        const d = new Date(inv.date || inv.created_at);
        return d >= startDate && d <= endDate && inv.status !== 'cancelled';
      } catch { return false; }
    });

    const chiffreAffaires = monthInvoices.reduce((sum: number, inv: any) =>
      sum + (Number(inv.totalHT) || Number(inv.subtotal) || 0), 0);

    const abattement = Math.round(chiffreAffaires * 0.10);
    const baseImposable = Math.max(0, chiffreAffaires - abattement);
    const tapDue = Math.round(baseImposable * tauxTAP);
    const penalite = 0;
    const totalAPayer = tapDue + penalite;

    const echeance = `20/${input.month.toString().padStart(2, '0')}/${input.year}`;

    const invoiceDetails = monthInvoices.map((inv: any) => ({
      ref: inv.reference || inv.invoice_number || inv.id || 'N/A',
      client: inv.clientName || inv.client_id || 'Client',
      ht: Math.round(Number(inv.totalHT) || Number(inv.subtotal) || 0),
    }));

    logger.info(`TAP calculated for ${input.month}/${input.year}: ${tapDue.toLocaleString()} DZD`);

    return {
      companyInfo: {
        name: company.name || config?.infosLegales?.raisonSociale || 'Entreprise',
        nif: company.nif || config?.infosLegales?.nif || '001234567890123',
        rc: company.rc || config?.infosLegales?.rc || '12/34-5678901',
        address: company.address || config?.infosLegales?.adresseComplete || 'Alger, Algérie',
        activity: company.industry || config?.infosLegales?.activitePrincipale || 'Services',
      },
      period: `${input.month.toString().padStart(2, '0')}/${input.year}`,
      chiffreAffaires: Math.round(chiffreAffaires),
      abattement,
      baseImposable,
      tauxTAP,
      tapDue,
      penalite,
      totalAPayer,
      echeance,
      details: { invoices: invoiceDetails },
    };
  } catch (error) {
    logger.error('TAP calculation error', { error });
    throw new Error('Erreur lors du calcul de la TAP');
  }
}

export function saveTAPDeclaration(result: TAPResult): void {
  const existing = localDatabase.findAll(TABLES.TAX_DECLARATIONS, { type: 'tap' } as any);
  const declaration = {
    id: `tap-${result.period.replace('/', '-')}-${Date.now()}`,
    type: 'tap',
    period_start: `01-${result.period}`,
    period_end: `31-${result.period}`,
    status: 'draft',
    total_amount: result.totalAPayer,
    submission_date: new Date().toISOString(),
    company_id: '',
    data: result,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  localDatabase.insert(TABLES.TAX_DECLARATIONS, declaration as any);
  logger.info(`TAP declaration saved for ${result.period}`);
}
