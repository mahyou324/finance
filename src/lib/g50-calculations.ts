import { localDatabase } from './database';
import { TAX_CONFIG } from './config';
import { loadEntrepriseConfig } from './entreprise-config';
import { logger } from './logger';

export interface G50Input {
  year: number;
  month: number;
  companyId?: string;
}

export interface G50Result {
  companyInfo: {
    name: string;
    nif: string;
    rc: string;
    address: string;
    activity: string;
  };
  period: string;
  caImposable: number;
  caExonere: number;
  tvaCollectee: number;
  tvaDeductible: number;
  tvaAPayer: number;
  creditTva: number;
  tap: number;
  irgSalaires: number;
  ibs: number;
  totalG50: number;
  details: {
    invoices: Array<{ ref: string; client: string; ht: number; tva: number; ttc: number }>;
    payrollSummary: { employees: number; totalGross: number; totalIRG: number };
  };
}

export function calculateG50(input: G50Input): G50Result {
  try {
    const startDate = new Date(input.year, input.month - 1, 1);
    const endDate = new Date(input.year, input.month, 0);

    const companies = localDatabase.getTable('companies');
    const company = companies[0] || {};

    const allInvoices = localDatabase.getTable('invoices');
    const monthInvoices = allInvoices.filter((inv: any) => {
      try {
        const invDate = new Date(inv.date || inv.created_at);
        return invDate >= startDate && invDate <= endDate;
      } catch { return false; }
    });

    let caImposable = 0;
    let caExonere = 0;
    let tvaCollectee = 0;

    const invoiceDetails = monthInvoices.map((inv: any) => {
      const rawHT = Number(inv.totalHT);
      const ht = !isNaN(rawHT) ? rawHT : (Number(inv.totalTTC) / (1 + (Number(inv.tvaRate) || 0.19)) || 0);
      const rawTVA = Number(inv.totalTVA);
      const tva = !isNaN(rawTVA) ? rawTVA : (Number(inv.totalTTC) - ht || 0);
      const rawTTC = Number(inv.totalTTC);
      const ttc = !isNaN(rawTTC) ? rawTTC : 0;
      const isExempt = Number(inv.tvaRate) === 0;

      if (isExempt) caExonere += ht;
      else caImposable += ht;
      tvaCollectee += tva;

      return {
        ref: inv.reference || inv.id || 'N/A',
        client: inv.clientName || 'Client',
        ht: Math.round(ht),
        tva: Math.round(tva),
        ttc: Math.round(ttc),
      };
    });

    const employees = localDatabase.getTable('employees');
    const totalGross = employees.reduce((sum: number, e: any) => sum + (Number(e.salary) || 0), 0);
    const totalIRG = Math.round(calculateIRGForG50(totalGross));

    const entrepriseConfig = loadEntrepriseConfig();
    const configFiscale = entrepriseConfig?.configFiscale;
    const tapRate = configFiscale?.tap?.taux || 0.02;
    const ibsRate = configFiscale?.ibs?.taux || 0.23;
    const tvaRate = configFiscale?.tva?.taux || TAX_CONFIG.tva.standard;

    const tap = Math.round(caImposable * tapRate);
    const expenseRatio = 0.40;
    const tvaDeductible = Math.round(caImposable * expenseRatio * tvaRate);
    const tvaAPayer = Math.max(0, tvaCollectee - tvaDeductible);
    const creditTva = Math.max(0, tvaDeductible - tvaCollectee);
    const estimatedProfit = Math.round(caImposable * 0.30);
    const ibs = Math.round(estimatedProfit * ibsRate);

    const totalG50 = tvaAPayer + tap + totalIRG + ibs;

    logger.info(`G50 calculated for ${input.month}/${input.year}: ${totalG50.toLocaleString()} DZD total`);

    return {
      companyInfo: {
        name: company.name || 'Entreprise',
        nif: company.nif || '001234567890123',
        rc: company.rc || '12345678901234',
        address: company.address || 'Alger, Algérie',
        activity: company.industry || 'Services',
      },
      period: `${input.month.toString().padStart(2, '0')}/${input.year}`,
      caImposable: Math.round(caImposable),
      caExonere: Math.round(caExonere),
      tvaCollectee: Math.round(tvaCollectee),
      tvaDeductible,
      tvaAPayer,
      creditTva,
      tap,
      irgSalaires: totalIRG,
      ibs,
      totalG50,
      details: {
        invoices: invoiceDetails,
        payrollSummary: {
          employees: employees.length,
          totalGross: Math.round(totalGross),
          totalIRG,
        },
      },
    };
  } catch (error) {
    logger.error('G50 calculation error', { error });
    throw new Error('Erreur lors du calcul du G50');
  }
}

function calculateIRGForG50(grossSalary: number): number {
  const cnasEmployee = Math.round(grossSalary * 0.09);
  const professionalExpenses = Math.min(grossSalary * 0.10, 1000);
  const taxable = Math.max(0, grossSalary - cnasEmployee - professionalExpenses);
  const brackets = TAX_CONFIG.irg.brackets;
  let irg = 0;

  for (const bracket of brackets) {
    if (taxable > bracket.min) {
      const bracketAmount = Math.min(taxable, bracket.max) - bracket.min;
      irg += bracketAmount * bracket.rate;
    }
  }

  return Math.round(irg);
}

export function getLastDayOfMonth(year: number, month: number): string {
  const lastDay = new Date(year, month, 0).getDate();
  return `${lastDay.toString().padStart(2, '0')}/${month.toString().padStart(2, '0')}/${year}`;
}
