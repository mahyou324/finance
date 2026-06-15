// Calculs de paie conformes à la réglementation algérienne — v2 Production
import { Employee } from '@/types';
import { TAX_CONFIG } from './config';
import { logger } from './logger';

export interface PayrollInput {
  employeeId: string;
  basicSalary: number;
  workingDays: number;
  standardWorkingDays: number;
  overtimeHours?: number;
  allowances?: {
    transport?: number;
    meal?: number;
    housing?: number;
    family?: number;
    other?: number;
  };
  absences?: {
    unpaidDays?: number;
    sickDays?: number;
  };
  period: {
    month: number;
    year: number;
  };
}

export interface PayrollOutput {
  employee: {
    id: string;
    name: string;
    position: string;
    nss?: string;
  };
  period: {
    month: number;
    year: number;
    workingDays: number;
    workedDays: number;
  };
  earnings: {
    basicSalary: number;
    overtime: number;
    allowances: {
      transport: number;
      meal: number;
      housing: number;
      family: number;
      other: number;
      total: number;
    };
    grossSalary: number;
  };
  deductions: {
    cnas: {
      employee: number;
      employer: number;
      rate: number;
      breakdown: {
        securiteSociale: number;
        assuranceChomage: number;
        retraite: number;
        mutuelle: number;
        total: number;
      };
    };
    irg: {
      amount: number;
      rate: number;
      taxableIncome: number;
      annualTaxableIncome?: number;
      annualIRG?: number;
      abatement40?: boolean;
    };
    other: number;
    totalDeductions: number;
  };
  netSalary: number;
  employerCharges: {
    cnas: number;
    cacobatph: number;
    total: number;
  };
  totalCost: number;
}

const SOCIAL_RATES = {
  CNAS_EMPLOYEE: TAX_CONFIG.cnas.employee,
  CNAS_EMPLOYER: TAX_CONFIG.cnas.employer,
  CACOBATPH: TAX_CONFIG.cacobatph,
  CNAS_SECURITE_SOCIALE: 0.0700,
  CNAS_ASSURANCE_CHOMAGE: 0.0025,
  CNAS_RETRAITE: 0.0100,
  CNAS_MUTUELLE: 0.0075,
};

const IRG_BRACKETS = TAX_CONFIG.irg.brackets;
const IRG_ABATEMENT_40_THRESHOLD = 300000;
const IRG_ABATEMENT_40_RATE = 0.40;

const PROFESSIONAL_EXPENSES_RATE = 0.10;
const PROFESSIONAL_EXPENSES_MAX = 1000;

const MINIMUM_WAGE = 20000;

function toCentimes(amount: number): number {
  return Math.round(amount * 100);
}

function fromCentimes(centimes: number): number {
  return centimes / 100;
}

export function calculatePayroll(input: PayrollInput, employee?: Employee): PayrollOutput {
  if (input.basicSalary < MINIMUM_WAGE) {
    throw new Error(`Le salaire de base ne peut pas être inférieur au SNMG (${MINIMUM_WAGE} DZD)`);
  }

  const basicSalaryC = toCentimes(input.basicSalary);
  const standardDaysC = toCentimes(input.standardWorkingDays);

  const dailySalaryC = Math.floor(basicSalaryC / input.standardWorkingDays);
  const proportionalBasicSalaryC = dailySalaryC * input.workingDays;

  let overtimeAmountC = 0;
  if (input.overtimeHours && input.overtimeHours > 0) {
    const hourlyRateC = Math.floor(basicSalaryC / (input.standardWorkingDays * 8));
    const first = Math.min(input.overtimeHours, 4);
    const additional = Math.max(input.overtimeHours - 4, 0);
    overtimeAmountC = Math.floor(first * hourlyRateC * 125 / 100) + Math.floor(additional * hourlyRateC * 150 / 100);
  }

  const a = input.allowances || {};
  const transportC = toCentimes(a.transport || 0);
  const mealC = toCentimes(a.meal || 0);
  const housingC = toCentimes(a.housing || 0);
  const familyC = toCentimes(a.family || 0);
  const otherC = toCentimes(a.other || 0);
  const allowancesTotalC = transportC + mealC + housingC + familyC + otherC;

  const grossSalaryC = proportionalBasicSalaryC + overtimeAmountC + allowancesTotalC;

  const cnasBaseC = proportionalBasicSalaryC + overtimeAmountC;
  const cnasEmployeeC = Math.floor(cnasBaseC * toCentimes(SOCIAL_RATES.CNAS_EMPLOYEE) / 100);
  const cnasEmployerC = Math.floor(cnasBaseC * toCentimes(SOCIAL_RATES.CNAS_EMPLOYER) / 100);
  const cnasBreakdown: { securiteSociale: number; assuranceChomage: number; retraite: number; mutuelle: number; total: number } = {
    securiteSociale: Math.floor(cnasBaseC * toCentimes(SOCIAL_RATES.CNAS_SECURITE_SOCIALE) / 100),
    assuranceChomage: Math.floor(cnasBaseC * toCentimes(SOCIAL_RATES.CNAS_ASSURANCE_CHOMAGE) / 100),
    retraite: Math.floor(cnasBaseC * toCentimes(SOCIAL_RATES.CNAS_RETRAITE) / 100),
    mutuelle: Math.floor(cnasBaseC * toCentimes(SOCIAL_RATES.CNAS_MUTUELLE) / 100),
    total: 0,
  };
  cnasBreakdown.total = cnasBreakdown.securiteSociale + cnasBreakdown.assuranceChomage + cnasBreakdown.retraite + cnasBreakdown.mutuelle;

  const irgAmountC = calculateIRGC(grossSalaryC, cnasBaseC);

  const totalDeductionsC = cnasEmployeeC + irgAmountC;
  const netSalaryC = grossSalaryC - totalDeductionsC;

  const cacobatphC = Math.floor(cnasBaseC * toCentimes(SOCIAL_RATES.CACOBATPH) / 100);

  const employerChargesTotalC = cnasEmployerC + cacobatphC;
  const totalCostC = grossSalaryC + employerChargesTotalC;

  const allowancesFmt = {
    transport: fromCentimes(transportC),
    meal: fromCentimes(mealC),
    housing: fromCentimes(housingC),
    family: fromCentimes(familyC),
    other: fromCentimes(otherC),
    total: fromCentimes(allowancesTotalC),
  };

  const taxableIncomeC = grossSalaryC - cnasEmployeeC - Math.min(Math.floor(grossSalaryC * toCentimes(PROFESSIONAL_EXPENSES_RATE) / 100), toCentimes(PROFESSIONAL_EXPENSES_MAX));

  return {
    employee: {
      id: input.employeeId,
      name: employee ? `${employee.first_name} ${employee.last_name}` : 'Employé',
      position: employee?.position || 'Non spécifié',
      nss: employee?.nss || employee?.employee_number,
    },
    period: {
      month: input.period.month,
      year: input.period.year,
      workingDays: input.standardWorkingDays,
      workedDays: input.workingDays,
    },
    earnings: {
      basicSalary: fromCentimes(proportionalBasicSalaryC),
      overtime: fromCentimes(overtimeAmountC),
      allowances: allowancesFmt,
      grossSalary: fromCentimes(grossSalaryC),
    },
    deductions: {
      cnas: {
        employee: fromCentimes(cnasEmployeeC),
        employer: fromCentimes(cnasEmployerC),
        rate: SOCIAL_RATES.CNAS_EMPLOYEE,
        breakdown: {
          securiteSociale: fromCentimes(cnasBreakdown.securiteSociale),
          assuranceChomage: fromCentimes(cnasBreakdown.assuranceChomage),
          retraite: fromCentimes(cnasBreakdown.retraite),
          mutuelle: fromCentimes(cnasBreakdown.mutuelle),
          total: fromCentimes(cnasBreakdown.total),
        },
      },
      irg: {
        amount: fromCentimes(irgAmountC),
        rate: fromCentimes(Math.floor(irgAmountC * 10000 / (taxableIncomeC || 1))),
        taxableIncome: fromCentimes(taxableIncomeC),
        annualTaxableIncome: fromCentimes(taxableIncomeC * 12),
        annualIRG: fromCentimes(irgAmountC * 12),
      },
      other: 0,
      totalDeductions: fromCentimes(totalDeductionsC),
    },
    netSalary: fromCentimes(netSalaryC),
    employerCharges: {
      cnas: fromCentimes(cnasEmployerC),
      cacobatph: fromCentimes(cacobatphC),
      total: fromCentimes(employerChargesTotalC),
    },
    totalCost: fromCentimes(totalCostC),
  };
}

function calculateIRGC(grossSalaryC: number, cnasBaseC: number): number {
  const cnasEmployeeC = Math.floor(cnasBaseC * toCentimes(SOCIAL_RATES.CNAS_EMPLOYEE) / 100);
  const professionalExpensesC = Math.min(
    Math.floor(grossSalaryC * toCentimes(PROFESSIONAL_EXPENSES_RATE) / 100),
    toCentimes(PROFESSIONAL_EXPENSES_MAX)
  );
  const monthlyTaxableC = grossSalaryC - cnasEmployeeC - professionalExpensesC;

  if (monthlyTaxableC <= 0) {
    return 0;
  }

  // Annualisation : IRG algérien calculé sur base annuelle
  let annualTaxableC = monthlyTaxableC * 12;

  // Abattement 40% pour salaires < 300 000 DA/an (Loi de finances 2025)
  const annualTaxable = fromCentimes(annualTaxableC);
  if (annualTaxable <= IRG_ABATEMENT_40_THRESHOLD) {
    annualTaxableC = Math.floor(annualTaxableC * (1 - IRG_ABATEMENT_40_RATE));
  }

  let annualIrgC = 0;
  for (const bracket of IRG_BRACKETS) {
    if (annualTaxableC > toCentimes(bracket.min)) {
      const bracketMinC = toCentimes(bracket.min);
      const bracketMaxC = bracket.max === Infinity ? Infinity : toCentimes(bracket.max);
      const taxableAtThisBracket = Math.min(
        annualTaxableC - bracketMinC,
        (bracketMaxC === Infinity ? annualTaxableC : bracketMaxC) - bracketMinC
      );
      annualIrgC += Math.floor(taxableAtThisBracket * toCentimes(bracket.rate) / 100);
    }
  }

  // Mensualisation du résultat
  return Math.floor(annualIrgC / 12);
}

export function calculateIRG(grossSalary: number): number {
  const grossSalaryC = toCentimes(grossSalary);
  return fromCentimes(calculateIRGC(grossSalaryC, grossSalaryC));
}

export function getIRGCalculationDetails(grossSalary: number): {
  grossSalary: number;
  cnasEmployee: number;
  professionalExpenses: number;
  taxableIncome: number;
  annualTaxableIncome: number;
  irgBreakdown: Array<{
    tranche: string;
    base: number;
    rate: number;
    amount: number;
  }>;
  totalIRG: number;
  annualIRG: number;
} {
  const grossSalaryC = toCentimes(grossSalary);
  const cnasEmployeeC = Math.floor(grossSalaryC * toCentimes(SOCIAL_RATES.CNAS_EMPLOYEE) / 100);
  const professionalExpensesC = Math.min(
    Math.floor(grossSalaryC * toCentimes(PROFESSIONAL_EXPENSES_RATE) / 100),
    toCentimes(PROFESSIONAL_EXPENSES_MAX)
  );
  const monthlyTaxableC = Math.max(0, grossSalaryC - cnasEmployeeC - professionalExpensesC);
  const annualTaxableC = monthlyTaxableC * 12;

  const breakdown: Array<{ tranche: string; base: number; rate: number; amount: number }> = [];
  let annualIrgC = 0;

  for (const bracket of IRG_BRACKETS) {
    if (annualTaxableC > toCentimes(bracket.min) && bracket.rate > 0) {
      const bracketMinC = toCentimes(bracket.min);
      const bracketMaxC = bracket.max === Infinity ? Infinity : toCentimes(bracket.max);
      const taxableAtThisBracket = Math.min(
        annualTaxableC - bracketMinC,
        (bracketMaxC === Infinity ? annualTaxableC : bracketMaxC) - bracketMinC
      );
      const amountC = Math.floor(taxableAtThisBracket * toCentimes(bracket.rate) / 100);

      breakdown.push({
        tranche: `${(bracket.min / 12).toLocaleString()} - ${bracket.max === Infinity ? '+' : (bracket.max / 12).toLocaleString()} DZD/mois`,
        base: fromCentimes(taxableAtThisBracket),
        rate: bracket.rate * 100,
        amount: fromCentimes(Math.floor(amountC / 12)),
      });
      annualIrgC += amountC;
    }
  }

  return {
    grossSalary,
    cnasEmployee: fromCentimes(cnasEmployeeC),
    professionalExpenses: fromCentimes(professionalExpensesC),
    taxableIncome: fromCentimes(monthlyTaxableC),
    annualTaxableIncome: fromCentimes(annualTaxableC),
    irgBreakdown: breakdown,
    totalIRG: fromCentimes(Math.floor(annualIrgC / 12)),
    annualIRG: fromCentimes(annualIrgC),
  };
}

export function validateInvoiceTotals(
  ht: number,
  tva: number,
  timbre: number,
  ttc: number
): { valid: boolean; expectedTTC: number; difference: number; message?: string } {
  const htC = toCentimes(ht);
  const tvaC = toCentimes(tva);
  const timbreC = toCentimes(timbre);
  const ttcC = toCentimes(ttc);
  const expectedTTCC = htC + tvaC + timbreC;
  const diff = Math.abs(ttcC - expectedTTCC);

  if (diff > 0) {
    return {
      valid: false,
      expectedTTC: fromCentimes(expectedTTCC),
      difference: fromCentimes(diff),
      message: `Le total TTC (${fromCentimes(ttcC).toFixed(2)} DZD) ne correspond pas à HT + TVA + Timbre (${fromCentimes(expectedTTCC).toFixed(2)} DZD). Écart de ${fromCentimes(diff).toFixed(2)} DZD.`,
    };
  }

  return { valid: true, expectedTTC: fromCentimes(expectedTTCC), difference: 0 };
}

export function calculatePaidLeave(
  basicSalary: number,
  leaveDays: number,
  workingDaysPerMonth: number = 22
): number {
  const basicSalaryC = toCentimes(basicSalary);
  const dailySalaryC = Math.floor(basicSalaryC / workingDaysPerMonth);
  return fromCentimes(dailySalaryC * leaveDays);
}

export function calculateSeverancePay(
  basicSalary: number,
  yearsOfService: number,
  monthsOfService: number = 0
): number {
  const totalMonths = yearsOfService * 12 + monthsOfService;
  const basicSalaryC = toCentimes(basicSalary);
  const severanceC = Math.floor((totalMonths * basicSalaryC) / 12);
  return fromCentimes(severanceC);
}

export function validatePayrollInput(input: PayrollInput): string[] {
  const errors: string[] = [];

  if (input.basicSalary < MINIMUM_WAGE) {
    errors.push(`Le salaire de base doit être au moins égal au SNMG (${MINIMUM_WAGE} DZD)`);
  }

  if (input.workingDays > input.standardWorkingDays) {
    errors.push('Le nombre de jours travaillés ne peut pas dépasser le nombre de jours ouvrables');
  }

  if (input.workingDays < 0 || input.standardWorkingDays < 0) {
    errors.push('Le nombre de jours ne peut pas être négatif');
  }

  if (input.overtimeHours && input.overtimeHours < 0) {
    errors.push("Le nombre d'heures supplémentaires ne peut pas être négatif");
  }

  if (input.period.month < 1 || input.period.month > 12) {
    errors.push('Le mois doit être entre 1 et 12');
  }

  if (input.period.year < 2020 || input.period.year > new Date().getFullYear() + 1) {
    errors.push("L'année doit être valide");
  }

  return errors;
}

export function verifyPayrollConsistency(output: PayrollOutput): { valid: boolean; messages: string[] } {
  const messages: string[] = [];
  const expectedNet = output.earnings.grossSalary - output.deductions.totalDeductions;
  const diff = Math.abs(expectedNet - output.netSalary);

  if (diff > 0.01) {
    messages.push(
      `Incohérence: Salaire net calculé (${expectedNet.toFixed(2)}) ≠ salaire net déclaré (${output.netSalary.toFixed(2)}). Écart: ${diff.toFixed(2)} DZD.`
    );
  }

  const expectedCost = output.earnings.grossSalary + output.employerCharges.total;
  const costDiff = Math.abs(expectedCost - output.totalCost);
  if (costDiff > 0.01) {
    messages.push(
      `Incohérence: Coût total calculé (${expectedCost.toFixed(2)}) ≠ coût total déclaré (${output.totalCost.toFixed(2)}).`
    );
  }

  if (messages.length > 0) {
    logger.error('[PAYROLL] Incohérence détectée', { messages });
  }

  return { valid: messages.length === 0, messages };
}
