import { localDatabase } from './database';
import { TAX_CONFIG } from './config';
import { logger } from './logger';

export interface DASInput {
  year: number;
  companyId?: string;
}

export interface DASEmployeeEntry {
  nss: string;
  fullName: string;
  hireDate: string;
  grossAnnuel: number;
  netAnnuel: number;
  irgAnnuel: number;
  cnasAnnuel: number;
  daysWorked: number;
  status: string;
}

export interface DASResult {
  companyInfo: {
    name: string;
    nif: string;
    rc: string;
    address: string;
    activity: string;
  };
  year: number;
  employees: DASEmployeeEntry[];
  totals: {
    totalEmployees: number;
    totalGross: number;
    totalNet: number;
    totalIRG: number;
    totalCNAS: number;
    totalEmployerCharges: number;
    totalCost: number;
  };
  generatedAt: string;
}

export function calculateDAS(input: DASInput): DASResult {
  try {
    const companies = localDatabase.getTable('companies');
    const company = companies[0] || {};
    const employees = localDatabase.getTable('employees');
    const payslips = localDatabase.getTable('payslips');

    const monthlyGrossPerEmployee: Record<string, number[]> = {};

    payslips.forEach((slip: any) => {
      const empId = slip.employeeId || slip.employeeName;
      if (!monthlyGrossPerEmployee[empId]) monthlyGrossPerEmployee[empId] = [];
      monthlyGrossPerEmployee[empId].push(Number(slip.grossSalary) || Number(slip.salary) || 0);
    });

    const employeeEntries: DASEmployeeEntry[] = employees.map((emp: any) => {
      const monthlySalary = Number(emp.salary) || 0;
      const cnasMonthly = Math.round(monthlySalary * TAX_CONFIG.cnas.employee);
      const professionalExpenses = Math.min(monthlySalary * 0.10, 1000);
      const taxableMonthly = Math.max(0, monthlySalary - cnasMonthly - professionalExpenses);

      let irgMonthly = 0;
      for (const bracket of TAX_CONFIG.irg.brackets) {
        if (taxableMonthly > bracket.min) {
          const amount = Math.min(taxableMonthly, bracket.max) - bracket.min;
          irgMonthly += amount * bracket.rate;
        }
      }
      irgMonthly = Math.round(irgMonthly);

      const monthsActive = monthlyGrossPerEmployee[emp.id || emp.name]?.length || 12;
      const grossAnnuel = monthlySalary * monthsActive;
      const netAnnuel = (monthlySalary - cnasMonthly - irgMonthly) * monthsActive;

      return {
        nss: emp.nss || emp.nssNumber || 'N/A',
        fullName: emp.name || 'N/A',
        hireDate: emp.hireDate || emp.startDate || '01/01/2020',
        grossAnnuel,
        netAnnuel,
        irgAnnuel: irgMonthly * monthsActive,
        cnasAnnuel: cnasMonthly * monthsActive,
        daysWorked: monthsActive * 22,
        status: emp.status || 'Actif',
      };
    });

    const totals = employeeEntries.reduce(
      (acc, e) => ({
        totalEmployees: acc.totalEmployees + 1,
        totalGross: acc.totalGross + e.grossAnnuel,
        totalNet: acc.totalNet + e.netAnnuel,
        totalIRG: acc.totalIRG + e.irgAnnuel,
        totalCNAS: acc.totalCNAS + e.cnasAnnuel,
        totalEmployerCharges: acc.totalEmployerCharges + Math.round(e.grossAnnuel * TAX_CONFIG.cnas.employer + e.grossAnnuel * TAX_CONFIG.cacobatph),
        totalCost: acc.totalCost + Math.round(e.grossAnnuel * (1 + TAX_CONFIG.cnas.employer + TAX_CONFIG.cacobatph)),
      }),
      { totalEmployees: 0, totalGross: 0, totalNet: 0, totalIRG: 0, totalCNAS: 0, totalEmployerCharges: 0, totalCost: 0 }
    );

    logger.info(`DAS calculated for ${input.year}: ${totals.totalEmployees} employees`);

    return {
      companyInfo: {
        name: company.name || 'Entreprise',
        nif: company.nif || '001234567890123',
        rc: company.rc || '12345678901234',
        address: company.address || 'Alger, Algérie',
        activity: company.industry || 'Services',
      },
      year: input.year,
      employees: employeeEntries,
      totals,
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('DAS calculation error', { error });
    throw new Error('Erreur lors du calcul de la DAS');
  }
}

export function generateDASFile(das: DASResult): string {
  const lines: string[] = [];
  lines.push(`CNAS - DECLARATION ANNUELLE DES SALAIRES ${das.year}`);
  lines.push(`================================================================`);
  lines.push(`Entreprise: ${das.companyInfo.name}`);
  lines.push(`NIF: ${das.companyInfo.nif} | RC: ${das.companyInfo.rc}`);
  lines.push(`Adresse: ${das.companyInfo.address}`);
  lines.push(`================================================================`);
  lines.push(``);
  lines.push(`NSS | Nom & Prenom | Brut Annuel | Net Annuel | IRG | CNAS | Jours`);
  lines.push(`----------------------------------------------------------------`);

  das.employees.forEach(e => {
    lines.push(`${e.nss} | ${e.fullName} | ${e.grossAnnuel} | ${e.netAnnuel} | ${e.irgAnnuel} | ${e.cnasAnnuel} | ${e.daysWorked}`);
  });

  lines.push(`----------------------------------------------------------------`);
  lines.push(`TOTAUX | ${das.totals.totalEmployees} employes`);
  lines.push(`Brut total: ${das.totals.totalGross} DZD`);
  lines.push(`Net total: ${das.totals.totalNet} DZD`);
  lines.push(`IRG total: ${das.totals.totalIRG} DZD`);
  lines.push(`CNAS total: ${das.totals.totalCNAS} DZD`);
  lines.push(`Charges patronales: ${das.totals.totalEmployerCharges} DZD`);
  lines.push(`================================================================`);
  lines.push(`Genere le: ${das.generatedAt}`);
  lines.push(`--- Fin du rapport ---`);

  return lines.join('\n');
}

export function generateEtat9421Lines(das: DASResult): Array<{
  nss: string;
  nom: string;
  salaireBrut: number;
  cotisations: number;
  irg: number;
  salaireNet: number;
}> {
  return das.employees.map(e => ({
    nss: e.nss,
    nom: e.fullName,
    salaireBrut: e.grossAnnuel,
    cotisations: e.cnasAnnuel,
    irg: e.irgAnnuel,
    salaireNet: e.netAnnuel,
  }));
}
