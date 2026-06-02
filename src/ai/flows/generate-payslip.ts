import QRCode from 'qrcode';
import { buildEnterpriseContext } from '../config';
import { localDatabase } from '@/lib/database';

export interface GeneratePayslipInput {
  employeeName: string;
  employeeRole: string;
  netSalary: number;
  employeeNSS?: string;
  hireDate?: string;
  children?: number;
}

export interface PayslipItem {
  description: string;
  amount: number;
}

export interface GeneratePayslipOutput {
  companyInfo: {
    name: string;
    address: string;
    nif: string;
    rc?: string;
    phone?: string;
    email?: string;
  };
  employeeInfo: {
    name: string;
    role: string;
    nss: string;
    hireDate: string;
    children?: number;
  };
  period: string;
  earnings: PayslipItem[];
  deductions: PayslipItem[];
  summary: {
    grossSalary: number;
    totalDeductions: number;
    netSalary: number;
    cnasp?: number;
    irg?: number;
    cacobatph?: number;
  };
  qrCodeDataUri: string;
}

export async function generatePayslip(input: GeneratePayslipInput): Promise<GeneratePayslipOutput> {
  const period = new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const context = buildEnterpriseContext();

  const companies = localDatabase.getTable('companies');
  const company = companies[0] || {};

  const grossSalary = Math.round(input.netSalary * 1.35);
  const cnasp = Math.round(grossSalary * 0.09);
  const irg = Math.round(calculateIRG(input.netSalary, input.children || 0));
  const cacobatph = Math.round(grossSalary * 0.015);
  const totalDeductions = cnasp + irg + cacobatph;
  const calculatedNet = grossSalary - totalDeductions;

  return {
    companyInfo: {
      name: company.name || context.companyName || "Entreprise",
      address: company.address || "Cité 1000 Logements, Bab Ezzouar, Alger",
      nif: company.nif || "001234567890123",
      rc: company.rc || "12345678901234",
      phone: company.phone || "+213 21 12 34 56",
      email: company.email || "contact@forsatech.dz",
    },
    employeeInfo: {
      name: input.employeeName,
      role: input.employeeRole,
      nss: input.employeeNSS || "N/A",
      hireDate: input.hireDate || "01/01/2020",
      children: input.children || 0,
    },
    period: period.charAt(0).toUpperCase() + period.slice(1),
    earnings: [
      { description: "Salaire de base", amount: grossSalary },
      { description: "Prime d'ancienneté", amount: Math.round(grossSalary * 0.05) },
      { description: "Indemnité de transport", amount: Math.round(grossSalary * 0.03) },
    ],
    deductions: [
      { description: "CNAS (9%)", amount: cnasp },
      { description: "IRG", amount: irg },
      { description: "CACOBATPH (1.5%)", amount: cacobatph },
    ],
    summary: {
      grossSalary,
      totalDeductions,
      netSalary: calculatedNet,
      cnasp,
      irg,
      cacobatph,
    },
    qrCodeDataUri: await QRCode.toDataURL(`FichePaie-${input.employeeName.replace(/\s/g, '')}-${Date.now()}`, { width: 120, margin: 1 }),
  };
}

function calculateIRG(netSalary: number, children: number): number {
  const abattement = children * 1500;
  const imposable = Math.max(0, netSalary - 30000 - abattement);

  if (imposable <= 0) return 0;
  if (imposable <= 10000) return Math.round(imposable * 0.23);
  if (imposable <= 25000) return Math.round(imposable * 0.27);
  if (imposable <= 50000) return Math.round(imposable * 0.30);
  if (imposable <= 100000) return Math.round(imposable * 0.33);
  return Math.round(imposable * 0.35);
}
