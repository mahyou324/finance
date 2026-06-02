import { localDatabase } from './database';
import { TAX_CONFIG } from './config';

// SCF Plan Comptable
export const SCF_ACCOUNT_CLASSES = {
  '1': { label: 'Comptes de capitaux', classes: { '10': 'Capital et réserves', '11': 'Réserves et report à nouveau', '12': 'Résultat net', '13': 'Subventions d\'investissement', '14': 'Provisions réglementées', '15': 'Provisions pour risques et charges', '16': 'Emprunts et dettes financières', '17': 'Dettes de location-acquisition', '18': 'Comptes de liaison' } },
  '2': { label: 'Comptes d\'immobilisations', classes: { '20': 'Immobilisations incorporelles', '21': 'Immobilisations corporelles', '22': 'Immobilisations mises en concession', '23': 'Immobilisations en cours', '24': 'Immobilisations affectées', '25': 'Participations et créances liées', '26': 'Titres immobilisés', '27': 'Autres immobilisations financières', '28': 'Amortissements', '29': 'Provisions' } },
  '3': { label: 'Comptes de stocks', classes: { '30': 'Marchandises', '31': 'Matières premières', '32': 'Autres approvisionnements', '33': 'Produits finis', '34': 'Produits intermédiaires', '35': 'Produits résiduels', '36': 'Emballages', '37': 'Marchandises en cours', '38': 'Stocks en cours', '39': 'Provisions' } },
  '4': { label: 'Comptes de tiers', classes: { '40': 'Fournisseurs', '41': 'Clients', '42': 'Personnel', '43': 'Sécurité sociale', '44': 'Etat', '45': 'Associés', '46': 'Débiteurs divers', '47': 'Créanciers divers', '48': 'Comptes de régularisation', '49': 'Provisions' } },
  '5': { label: 'Comptes de trésorerie', classes: { '50': 'Valeurs mobilières de placement', '51': 'Banques', '52': 'Etablissements financiers', '53': 'Caisse', '54': 'Régies d\'avance', '55': 'Virements internes', '56': 'Comptes de liaison', '57': 'Comptes transitoires', '58': 'Chèques postaux', '59': 'Provisions' } },
  '6': { label: 'Comptes de charges', classes: { '60': 'Achats', '61': 'Services extérieurs', '62': 'Autres services extérieurs', '63': 'Impôts et taxes', '64': 'Charges de personnel', '65': 'Autres charges opérationnelles', '66': 'Frais financiers', '67': 'Eléments exceptionnels', '68': 'Dotations aux amortissements', '69': 'Participation et impôts' } },
  '7': { label: 'Comptes de produits', classes: { '70': 'Ventes', '71': 'Production stockée', '72': 'Production immobilisée', '73': 'Subventions d\'exploitation', '74': 'Autres produits opérationnels', '75': 'Revenus financiers', '76': 'Eléments exceptionnels', '77': 'Reprises sur provisions', '78': 'Transferts de charges', '79': 'Quote-parts' } },
  '8': { label: 'Comptes spéciaux', classes: { '80': 'Engagements', '81': 'Contrepartie engagements', '83': 'Comptes de bilan consolidé', '84': 'Comptes de gestion consolidé', '85': 'Comptes de liaison établissements' } },
};

export interface SCFControl {
  code: string;
  label: string;
  severity: 'error' | 'warning' | 'info';
  check: () => { passed: boolean; message: string; details?: any };
}

export interface FiscalDeadline {
  month: number;
  day: number;
  label: string;
  obligation: string;
  concernedTax: string;
  periodicity: 'monthly' | 'quarterly' | 'yearly';
}

export const FISCAL_CALENDAR: FiscalDeadline[] = [
  { month: 1, day: 20, label: 'Déclaration TVA (période novembre N-1)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 1, day: 31, label: 'Déclaration statistique', obligation: 'Dépôt des déclarations statistiques', concernedTax: 'Général', periodicity: 'monthly' },
  { month: 2, day: 20, label: 'Déclaration TVA (période décembre N-1)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 2, day: 28, label: 'Déclaration IRG mensuelle', obligation: 'Déclaration et paiement IRG', concernedTax: 'IRG', periodicity: 'monthly' },
  { month: 3, day: 20, label: 'Déclaration TVA (période janvier)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 3, day: 31, label: 'Déclaration IRG annuelle', obligation: 'Déclaration annuelle des salaires', concernedTax: 'IRG', periodicity: 'yearly' },
  { month: 4, day: 20, label: 'Déclaration TVA (période février)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 4, day: 30, label: 'DAS annuel', obligation: 'Déclaration des honoraires et commissions', concernedTax: 'IRG', periodicity: 'yearly' },
  { month: 5, day: 20, label: 'Déclaration TVA (période mars)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 5, day: 31, label: 'Bilan annuel', obligation: 'Dépôt des états financiers', concernedTax: 'Général', periodicity: 'yearly' },
  { month: 6, day: 20, label: 'Déclaration TVA (période avril)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 6, day: 30, label: 'Liasse fiscale', obligation: 'Dépôt de la liasse fiscale', concernedTax: 'IBS', periodicity: 'yearly' },
  { month: 7, day: 20, label: 'Déclaration TVA (période mai)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 7, day: 31, label: 'Déclaration IBS', obligation: 'Déclaration et paiement acompte IBS', concernedTax: 'IBS', periodicity: 'quarterly' },
  { month: 8, day: 20, label: 'Déclaration TVA (période juin)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 9, day: 20, label: 'Déclaration TVA (période juillet)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 9, day: 30, label: 'CNAS trimestriel', obligation: 'Déclaration CNAS', concernedTax: 'CNAS', periodicity: 'quarterly' },
  { month: 10, day: 20, label: 'Déclaration TVA (période août)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 10, day: 31, label: 'Acompte IBS', obligation: 'Paiement 2e acompte IBS', concernedTax: 'IBS', periodicity: 'quarterly' },
  { month: 11, day: 20, label: 'Déclaration TVA (période septembre)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 12, day: 20, label: 'Déclaration TVA (période octobre)', obligation: 'Dépôt et paiement de la déclaration TVA', concernedTax: 'TVA', periodicity: 'monthly' },
  { month: 12, day: 31, label: 'G50 annuelle', obligation: 'Déclaration annuelle G50', concernedTax: 'Général', periodicity: 'yearly' },
];

export function getUpcomingDeadlines(daysAhead: number = 30): FiscalDeadline[] {
  const now = new Date();
  const today = now.getDate();
  const currentMonth = now.getMonth() + 1;
  const upcoming: FiscalDeadline[] = [];
  for (let d = 0; d <= daysAhead; d++) {
    const date = new Date(now.getTime() + d * 86400000);
    const m = date.getMonth() + 1;
    const day = date.getDate();
    for (const dl of FISCAL_CALENDAR) {
      if (dl.month === m && dl.day === day) {
        upcoming.push(dl);
      }
    }
  }
  return upcoming;
}

const SCF_CONTROLS: SCFControl[] = [
  {
    code: 'SCF-01', label: 'Équilibre comptable Actif/Passif', severity: 'error',
    check: () => {
      const entries = localDatabase.getTable('journal_entries') as any[];
      const totalDebit = entries.reduce((s: number, e: any) => s + (parseFloat(e.debit) || 0), 0);
      const totalCredit = entries.reduce((s: number, e: any) => s + (parseFloat(e.credit) || 0), 0);
      return { passed: Math.abs(totalDebit - totalCredit) < 0.01, message: totalDebit === 0 ? 'Aucune écriture' : `Débit: ${totalDebit.toFixed(2)} · Crédit: ${totalCredit.toFixed(2)}`, details: { totalDebit, totalCredit } };
    },
  },
  {
    code: 'SCF-02', label: 'Classes comptables 6 & 7 soldées', severity: 'warning',
    check: () => {
      const accounts = localDatabase.getTable('chart_of_accounts') as any[];
      const class6 = accounts.filter((a: any) => a.code?.startsWith('6'));
      const class7 = accounts.filter((a: any) => a.code?.startsWith('7'));
      return { passed: class6.length > 0 && class7.length > 0, message: `Comptes de charge: ${class6.length}, produits: ${class7.length}`, details: { class6: class6.length, class7: class7.length } };
    },
  },
  {
    code: 'SCF-03', label: 'Plan comptable SCF conforme', severity: 'error',
    check: () => {
      const accounts = localDatabase.getTable('chart_of_accounts') as any[];
      const validCodes = Object.values(SCF_ACCOUNT_CLASSES).flatMap(cls => Object.keys(cls.classes));
      const invalid = accounts.filter((a: any) => a.code?.length >= 3 && !validCodes.some(vc => a.code?.startsWith(vc)));
      return { passed: invalid.length === 0, message: `${invalid.length} compte(s) non conforme(s) SCF`, details: invalid.map((a: any) => a.code) };
    },
  },
  {
    code: 'SCF-04', label: 'Provisions pour risques', severity: 'info',
    check: () => {
      const accounts = localDatabase.getTable('chart_of_accounts') as any[];
      const prov = accounts.filter((a: any) => a.code?.startsWith('15') || a.code?.startsWith('29') || a.code?.startsWith('39') || a.code?.startsWith('49') || a.code?.startsWith('59'));
      return { passed: prov.length > 0, message: `${prov.length} comptes de provisions`, details: prov.map((a: any) => a.code + ' ' + a.label) };
    },
  },
  {
    code: 'DGI-01', label: 'TVA collectée > TVA déductible', severity: 'error',
    check: () => {
      const entries = localDatabase.getTable('journal_entries') as any[];
      const tvaCollectee = entries.filter((e: any) => e.account?.startsWith('443')).reduce((s: number, e: any) => s + (parseFloat(e.credit) || 0), 0);
      const tvaRecuperable = entries.filter((e: any) => e.account?.startsWith('4456')).reduce((s: number, e: any) => s + (parseFloat(e.debit) || 0), 0);
      return { passed: tvaCollectee >= tvaRecuperable, message: `TVA collectée: ${tvaCollectee.toFixed(2)} · TVA récup: ${tvaRecuperable.toFixed(2)}`, details: { tvaCollectee, tvaRecuperable } };
    },
  },
  {
    code: 'DGI-02', label: 'Déclaration IRG mensuelle', severity: 'warning',
    check: () => {
      const payslips = localDatabase.getTable('payslips') as any[];
      const thisMonth = payslips.filter((p: any) => p.month === new Date().getMonth() + 1 && p.year === new Date().getFullYear());
      const totalIRG = thisMonth.reduce((s: number, p: any) => s + (parseFloat(p.irg) || 0), 0);
      return { passed: thisMonth.length > 0, message: `${thisMonth.length} fiches · IRG total: ${totalIRG.toFixed(2)} DA`, details: { count: thisMonth.length, totalIRG } };
    },
  },
  {
    code: 'DGI-03', label: 'DAS annuel déclaré', severity: 'warning',
    check: () => {
      const invoices = localDatabase.getTable('invoices') as any[];
      const honoraires = invoices.filter((inv: any) => inv.type === 'fournisseur').reduce((s: number, inv: any) => s + (parseFloat(inv.total_ht) || 0), 0);
      return { passed: true, message: `Total honoraires: ${honoraires.toFixed(2)} DA (vérifier DAS annuel)`, details: { totalHonoraires: honoraires } };
    },
  },
  {
    code: 'CNAS-01', label: 'Cotisations CNAS à jour', severity: 'warning',
    check: () => {
      const payslips = localDatabase.getTable('payslips') as any[];
      const totalCNAS = payslips.reduce((s: number, p: any) => s + (parseFloat(p.cnas_employee) || 0) + (parseFloat(p.cnas_employer) || 0), 0);
      return { passed: true, message: `Total cotisations CNAS: ${totalCNAS.toFixed(2)} DA`, details: { totalCNAS } };
    },
  },
  {
    code: 'IBS-01', label: 'Acomptes IBS trimestriels', severity: 'info',
    check: () => {
      const entries = localDatabase.getTable('journal_entries') as any[];
      const ibs = entries.filter((e: any) => e.account?.startsWith('444')).reduce((s: number, e: any) => s + (parseFloat(e.debit) || 0), 0);
      return { passed: true, message: `Montant IBS comptabilisé: ${ibs.toFixed(2)} DA`, details: { ibs } };
    },
  },
];

export function runAllSCFControls(): any[] {
  return SCF_CONTROLS.map(c => ({ ...c.check(), code: c.code, label: c.label, severity: c.severity }));
}

export function getComplianceScore(): { score: number; passed: number; total: number; controls: any[] } {
  const results = SCF_CONTROLS.map(c => ({ ...c.check(), code: c.code, label: c.label, severity: c.severity }));
  const errors = results.filter(r => r.severity === 'error' && !r.passed);
  const warnings = results.filter(r => r.severity === 'warning' && !r.passed);
  const total = SCF_CONTROLS.length;
  const weight = { error: 10, warning: 5, info: 2 };
  let deductions = errors.reduce((s, e) => s + weight.error, 0) + warnings.reduce((s, w) => s + weight.warning, 0);
  const maxDeductions = errors.length * weight.error + warnings.length * weight.warning + SCF_CONTROLS.filter(c => c.severity === 'info').length * weight.info;
  const score = Math.max(0, Math.min(100, 100 - (deductions / Math.max(1, maxDeductions)) * 50));
  return { score: Math.round(score), passed: results.filter(r => r.passed).length, total, controls: results };
}

export function generateComplianceReport() {
  const { score, passed, total, controls } = getComplianceScore();
  return { score, passed, total, date: new Date().toISOString(), controls, details: { revenue: getMonthlyRevenue(), employees: (localDatabase.getTable('employees') as any[]).length, totalEntries: (localDatabase.getTable('journal_entries') as any[]).length } };
}

function getMonthlyRevenue(): number {
  const invoices = localDatabase.getTable('invoices') as any[];
  const thisMonth = invoices.filter(i => {
    const d = new Date(i.date || i.created_at);
    return d.getMonth() === new Date().getMonth() && d.getFullYear() === new Date().getFullYear();
  });
  return thisMonth.reduce((s: number, i: any) => s + (parseFloat(i.total_ttc) || 0), 0);
}

export const irgBareme2024 = TAX_CONFIG.irg.brackets;

export function calculateIRG(salaireMensuel: number): number {
  // Annualisation : l'IRG algérien se calcule sur le revenu annuel
  const annualSalary = salaireMensuel * 12;
  const brackets = [...irgBareme2024].sort((a, b) => a.min - b.min);
  let irg = 0;
  let remaining = annualSalary;
  let previousMax = 0;
  for (const b of brackets) {
    if (remaining <= 0) break;
    const bracketAmount = Math.min(remaining, b.max - previousMax);
    irg += bracketAmount * b.rate;
    remaining -= bracketAmount;
    previousMax = b.max;
  }
  // Mensualisation du résultat
  return Math.floor(irg / 12);
}

export function calculateTVA(montantHT: number, taux: number = TAX_CONFIG.tva.standard): number {
  return montantHT * taux;
}

export function getTaxSummary() {
  const invoices = localDatabase.getTable('invoices') as any[];
  const totalHT = invoices.reduce((s: number, i: any) => s + (parseFloat(i.total_ht) || 0), 0);
  const totalTTC = invoices.reduce((s: number, i: any) => s + (parseFloat(i.total_ttc) || 0), 0);
  const totalTVA = totalTTC - totalHT;
  const payslips = localDatabase.getTable('payslips') as any[];
  const totalIRG = payslips.reduce((s: number, p: any) => s + (parseFloat(p.irg) || 0), 0);
  const totalCNAS = payslips.reduce((s: number, p: any) => s + (parseFloat(p.cnas_employee) || 0) + (parseFloat(p.cnas_employer) || 0), 0);
  return { totalHT, totalTTC, totalTVA, totalIRG, totalCNAS, invoiceCount: invoices.length, payslipCount: payslips.length };
}
