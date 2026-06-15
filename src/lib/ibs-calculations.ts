import { localDatabase } from './database';
import { TAX_CONFIG, TABLES } from './config';
import { loadEntrepriseConfig } from './entreprise-config';
import { logger } from './logger';

export interface IBSInput {
  year: number;
  regime?: 'normal' | 'simplifie' | 'reduit';
}

export interface IBSResult {
  companyInfo: {
    name: string; nif: string; rc: string; address: string; activity: string;
    regimeFiscal: string; formeJuridique: string;
  };
  exercice: number;
  chiffreAffaires: number;
  achats: number;
  fraisPersonnel: number;
  dotationsAmortissements: number;
  autresCharges: number;
  totalCharges: number;
  resultatAvantImpots: number;
  abattement: number;
  resultatImposable: number;
  tauxIBS: number;
  ibsDu: number;
  acomptes: IBSAcompte[];
  totalAcomptes: number;
  soldeIBS: number;
  regime: string;
}

export interface IBSAcompte {
  numero: number;
  echeance: string;
  montant: number;
  paye: boolean;
}

const IBS_RATES = {
  normal: 0.26,
  reduit: 0.19,
  exonere: 0,
} as const;

export function calculateIBS(input: IBSInput): IBSResult {
  try {
    const config = loadEntrepriseConfig();
    const companies = localDatabase.getTable(TABLES.COMPANIES);
    const company = companies[0] || {};

    const regime = input.regime || config?.configFiscale?.ibs?.type || 'normal';
    const tauxIBS = regime === 'reduit' ? IBS_RATES.reduit : IBS_RATES.normal;

    const startDate = new Date(input.year, 0, 1);
    const endDate = new Date(input.year, 11, 31);

    const allInvoices = localDatabase.getTable(TABLES.INVOICES);
    const yearInvoices = allInvoices.filter((inv: any) => {
      try {
        const d = new Date(inv.date || inv.created_at);
        return d >= startDate && d <= endDate && inv.status !== 'cancelled';
      } catch { return false; }
    });

    const allExpenses = localDatabase.getTable('expense_reports');
    const yearExpenses = allExpenses.filter((e: any) => {
      try {
        const d = new Date(e.created_at);
        return d >= startDate && d <= endDate && e.status === 'valide';
      } catch { return false; }
    });

    const allPayslips = localDatabase.getTable(TABLES.PAYSLIPS);
    const yearPayslips = allPayslips.filter((p: any) => {
      try {
        const d = new Date(p.created_at);
        return d >= startDate && d <= endDate;
      } catch { return false; }
    });

    const allJournalEntries = localDatabase.getTable(TABLES.JOURNAL_ENTRIES);

    const chiffreAffaires = yearInvoices.reduce((sum: number, inv: any) =>
      sum + (Number(inv.totalHT) || Number(inv.subtotal) || 0), 0);

    const achats = yearExpenses
      .filter((e: any) => e.items?.some((i: any) => ['Fournitures', 'Transport', 'Carburant'].includes(i.category)))
      .reduce((sum: number, e: any) => sum + (e.total || 0), 0);

    const fraisPersonnel = yearPayslips.reduce((sum: number, p: any) =>
      sum + (Number(p.gross_salary) || Number(p.total_cost) || 0), 0);

    const dotationsAmortissements = Math.round(chiffreAffaires * 0.05);

    const autresCharges = yearExpenses
      .filter((e: any) => e.items?.some((i: any) => !['Fournitures', 'Transport', 'Carburant'].includes(i.category)))
      .reduce((sum: number, e: any) => sum + (e.total || 0), 0);

    const totalCharges = achats + fraisPersonnel + dotationsAmortissements + autresCharges;
    const resultatAvantImpots = Math.max(0, chiffreAffaires - totalCharges);
    const abattement = regime === 'simplifie' ? Math.round(resultatAvantImpots * 0.20) : 0;
    const resultatImposable = Math.max(0, resultatAvantImpots - abattement);
    const ibsDu = Math.round(resultatImposable * tauxIBS);

    const acompteMontant = Math.round(ibsDu * 0.5);
    const acomptes: IBSAcompte[] = [
      { numero: 1, echeance: `20/03/${input.year}`, montant: acompteMontant, paye: false },
      { numero: 2, echeance: `20/06/${input.year}`, montant: acompteMontant, paye: false },
      { numero: 3, echeance: `20/09/${input.year}`, montant: acompteMontant, paye: false },
    ];
    const totalAcomptes = acomptes.reduce((s, a) => s + a.montant, 0);
    const soldeIBS = Math.max(0, ibsDu - totalAcomptes);

    logger.info(`IBS calculated for ${input.year}: ${ibsDu.toLocaleString()} DZD (taux: ${(tauxIBS * 100)}%)`);

    return {
      companyInfo: {
        name: company.name || config?.infosLegales?.raisonSociale || 'Entreprise',
        nif: company.nif || config?.infosLegales?.nif || '001234567890123',
        rc: company.rc || config?.infosLegales?.rc || '12/34-5678901',
        address: company.address || config?.infosLegales?.adresseComplete || 'Alger, Algérie',
        activity: company.industry || config?.infosLegales?.activitePrincipale || 'Services',
        regimeFiscal: regime === 'reduit' ? 'Régime réduit (19%)' : 'Régime normal (26%)',
        formeJuridique: config?.infosLegales?.formeJuridique || 'SARL',
      },
      exercice: input.year,
      chiffreAffaires: Math.round(chiffreAffaires),
      achats: Math.round(achats),
      fraisPersonnel: Math.round(fraisPersonnel),
      dotationsAmortissements,
      autresCharges: Math.round(autresCharges),
      totalCharges: Math.round(totalCharges),
      resultatAvantImpots,
      abattement,
      resultatImposable,
      tauxIBS,
      ibsDu,
      acomptes,
      totalAcomptes,
      soldeIBS,
      regime: regime === 'reduit' ? 'Régime réduit (19%)' : 'Régime normal (26%)',
    };
  } catch (error) {
    logger.error('IBS calculation error', { error });
    throw new Error('Erreur lors du calcul de l\'IBS');
  }
}

export function saveIBSDeclaration(result: IBSResult): void {
  const existing = localDatabase.findAll(TABLES.TAX_DECLARATIONS, { type: 'ibs' } as any);
  const declaration = {
    id: `ibs-${result.exercice}-${Date.now()}`,
    type: 'ibs',
    period_start: `01-01-${result.exercice}`,
    period_end: `31-12-${result.exercice}`,
    status: 'draft',
    total_amount: result.ibsDu,
    submission_date: new Date().toISOString(),
    company_id: '',
    data: result,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  localDatabase.insert(TABLES.TAX_DECLARATIONS, declaration as any);
  logger.info(`IBS declaration saved for ${result.exercice}`);
}
