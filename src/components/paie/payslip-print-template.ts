'use client';

import type { PayrollOutput } from '@/lib/payroll-calculations';

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

function fmt(n: number): string {
  return n.toLocaleString('fr-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' DZD';
}

function numberToWords(amount: number): string {
  if (amount === 0) return 'zéro dinars';
  if (amount < 1000) return Math.floor(amount).toString() + ' dinars';
  if (amount < 1000000) {
    const k = Math.floor(amount / 1000);
    const r = Math.floor(amount % 1000);
    return k + ' mille' + (r > 0 ? ' ' + r : '') + ' dinars';
  }
  return Math.floor(amount).toLocaleString('fr-DZ') + ' dinars';
}

export function generatePrintablePayslipHTML(
  result: PayrollOutput,
  company?: { name?: string; address?: string; phone?: string; email?: string; nif?: string; rc?: string },
  qrCodeDataUri?: string
): string {
  const c = company || {};
  const p = result;
  const monthLabel = MONTHS[p.period.month - 1];

  const row = (label: string, base: string, val: string, isTotal = false) =>
    `<tr class="${isTotal ? 'total-row' : ''}"><td>${label}</td><td style="text-align:center">${base}</td><td class="amount">${val}</td></tr>`;

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><title>Fiche de Paie - ${monthLabel} ${p.period.year}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}@page{size:A4;margin:15mm}
body{font-family:Arial,sans-serif;font-size:11px;color:#333;padding:0;margin:0}
.payslip{width:100%;max-width:180mm;margin:0 auto}
.header{background:#1e40af;color:#fff;padding:12px 15px;margin-bottom:15px;display:flex;justify-content:space-between}
.company-info h1{font-size:16px;margin-bottom:6px}.company-info p{font-size:9px;opacity:.9}
.payslip-title{text-align:right}.payslip-title h2{font-size:14px;margin-bottom:6px}
.section{margin-bottom:12px}.section h3{color:#1e40af;font-size:12px;margin-bottom:8px;padding-bottom:3px;border-bottom:1px solid #1e40af}
.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin-bottom:12px}
.info-row{display:flex;justify-content:space-between;margin-bottom:4px;padding:2px 0;border-bottom:1px dotted #ddd}
.info-row label{font-weight:600;color:#666;font-size:10px}.info-row span{font-weight:500;font-size:10px}
table.salary{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:10px}
table.salary th,table.salary td{border:1px solid #ddd;padding:4px 6px;text-align:left}
table.salary th{background:#f8f9fa;font-weight:700;font-size:9px}
.amount{text-align:right;font-family:'Courier New',monospace;font-size:10px}
.section-header td{background:#e9ecef;font-weight:700;color:#1e40af}
.gains-total{background:#dbeafe;color:#1e40af}.deductions-total{background:#fee2e2;color:#dc2626}
.net-pay{background:#d1fae5;color:#059669;font-size:14px;font-weight:700}
.irg-box{background:#eff6ff;border:1px solid #bfdbfe;border-radius:3px;padding:8px;margin-bottom:10px;font-size:9px}
.irg-box h4{color:#1e40af;margin-bottom:6px;font-size:10px}
.charges{background:#f8f9fa;border-radius:3px;padding:8px;margin-bottom:10px;font-size:9px}
.charges-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.charge-item{display:flex;justify-content:space-between;padding:8px;background:#fff;border-radius:3px}
.charge-item.total{grid-column:1/-1;background:#dbeafe;font-weight:700;color:#1e40af}
.signatures{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin:15px 0 10px}
.sig-box{text-align:center}.sig-area{height:50px;border:1px dashed #ccc;border-radius:3px;margin-bottom:4px;display:flex;align-items:center;justify-content:center;color:#999;font-size:8px}
.legal{text-align:center;font-size:8px;color:#666;border-top:1px solid #ddd;padding-top:8px;margin-bottom:5px}
@media print{@page{size:A4;margin:10mm}body{font-size:10px;-webkit-print-color-adjust:exact;color-adjust:exact}.header{background:#1e40af !important;color:#fff !important;-webkit-print-color-adjust:exact;color-adjust:exact}}
</style></head><body>
<div class="payslip">
  <div class="header">
    <div class="company-info">
      <h1>${c.name || 'Entreprise'}</h1>
      <p>${c.address || ''}</p>
      <p>${c.phone ? 'Tél: '+c.phone : ''}${c.email ? ' • Email: '+c.email : ''}</p>
      <p>${c.nif ? 'NIF: '+c.nif : ''}${c.rc ? ' • RC: '+c.rc : ''}</p>
    </div>
    <div class="payslip-title">
      <h2>BULLETIN DE PAIE</h2>
      <p>${monthLabel} ${p.period.year}</p>
      <p style="font-size:10px">N° ${p.employee.id}-${String(p.period.month).padStart(2,'0')}-${p.period.year}</p>
    </div>
  </div>

  <div class="section"><h3>INFORMATIONS EMPLOYÉ</h3>
    <div class="info-grid">
      <div>
        <div class="info-row"><label>Nom et Prénom:</label><span>${p.employee.name}</span></div>
        <div class="info-row"><label>Matricule:</label><span>${p.employee.id}</span></div>
        <div class="info-row"><label>Fonction:</label><span>${p.employee.position}</span></div>
        <div class="info-row"><label>N° Sécurité Sociale:</label><span>${p.employee.nss || 'N/A'}</span></div>
      </div>
      <div>
        <div class="info-row"><label>Période:</label><span>${monthLabel} ${p.period.year}</span></div>
        <div class="info-row"><label>Jours:</label><span>${p.period.workedDays}/${p.period.workingDays}</span></div>
        <div class="info-row"><label>Statut:</label><span>Actif</span></div>
      </div>
    </div>
  </div>

  <div class="section"><h3>DÉTAIL DES GAINS ET RETENUES</h3>
    <table class="salary">
      <thead><tr><th>DÉSIGNATION</th><th style="text-align:center">BASE/TAUX</th><th style="text-align:right">MONTANT (DZD)</th></tr></thead>
      <tbody>
        <tr class="section-header"><td colspan="3"><strong>GAINS</strong></td></tr>
        ${row('Salaire de base', `${p.period.workedDays}/${p.period.workingDays} jours`, fmt(p.earnings.basicSalary))}
        ${p.earnings.overtime > 0 ? row('Heures supplémentaires', '-', fmt(p.earnings.overtime)) : ''}
        ${p.earnings.allowances.transport > 0 ? row('Indemnité de transport', 'Forfait', fmt(p.earnings.allowances.transport)) : ''}
        ${p.earnings.allowances.meal > 0 ? row('Indemnité de panier', 'Forfait', fmt(p.earnings.allowances.meal)) : ''}
        ${p.earnings.allowances.family > 0 ? row('Allocation familiale', 'Forfait', fmt(p.earnings.allowances.family)) : ''}
        ${p.earnings.allowances.housing > 0 ? row('Indemnité de logement', 'Forfait', fmt(p.earnings.allowances.housing)) : ''}
        ${p.earnings.allowances.other > 0 ? row('Autres indemnités', '-', fmt(p.earnings.allowances.other)) : ''}
        <tr class="gains-total"><td><strong>TOTAL GAINS</strong></td><td></td><td class="amount"><strong>${fmt(p.earnings.grossSalary)}</strong></td></tr>

        <tr class="section-header"><td colspan="3"><strong>RETENUES</strong></td></tr>
        ${row('Cotisation CNAS', '9%', '-' + fmt(p.deductions.cnas.employee))}
        ${row('Impôt sur le Revenu (IRG)', 'Progressif', '-' + fmt(p.deductions.irg.amount))}
        ${p.deductions.other > 0 ? row('Autres retenues', '-', '-' + fmt(p.deductions.other)) : ''}
        <tr class="deductions-total"><td><strong>TOTAL RETENUES</strong></td><td></td><td class="amount"><strong>-${fmt(p.deductions.totalDeductions)}</strong></td></tr>

        <tr class="net-pay"><td><strong>NET À PAYER</strong></td><td></td><td class="amount"><strong>${fmt(p.netSalary)}</strong></td></tr>
      </tbody>
    </table>
  </div>

  <div class="irg-box">
    <h4>Calcul IRG (Barème 2025)</h4>
    <div><p style="display:flex;justify-content:space-between;margin-bottom:3px"><span>Brut annuel:</span><span>${fmt(p.earnings.grossSalary * 12)}</span></p>
    <p style="display:flex;justify-content:space-between;margin-bottom:3px"><span>CNAS annuelle:</span><span>-${fmt(p.deductions.cnas.employee * 12)}</span></p>
    <p style="display:flex;justify-content:space-between;margin-bottom:3px"><span>Abattement 10%:</span><span>-${fmt(Math.min(p.earnings.grossSalary * 12 * 0.10, 12000))}</span></p>
    <p style="display:flex;justify-content:space-between;margin-bottom:3px"><span>Imposable annuel:</span><span>${fmt(p.deductions.irg.taxableIncome * 12)}</span></p>
    <p style="display:flex;justify-content:space-between"><span><strong>IRG mensuel:</strong></span><span><strong>${fmt(p.deductions.irg.amount)}</strong></span></p></div>
  </div>

  <div class="charges">
    <h4 style="color:#1e40af;margin-bottom:10px">Charges patronales</h4>
    <div class="charges-grid">
      <div class="charge-item"><span>CNAS Employeur (25%):</span><span>${fmt(p.employerCharges.cnas)}</span></div>
      <div class="charge-item"><span>CACOBATPH (1.5%):</span><span>${fmt(p.employerCharges.cacobatph)}</span></div>
      <div class="charge-item total"><span><strong>Coût total employeur:</strong></span><span><strong>${fmt(p.totalCost)}</strong></span></div>
    </div>
  </div>

  <div class="signatures">
    <div class="sig-box"><div class="sig-area">Cachet de l'entreprise</div><p>Cachet et signature</p></div>
    <div class="sig-box"><div class="sig-area">Signature du Directeur</div><p>Directeur Général</p></div>
    <div class="sig-box">${qrCodeDataUri ? `<img src="${qrCodeDataUri}" alt="QR" style="width:60px;height:60px;image-rendering:pixelated" />` : '<div class="sig-area">QR</div>'}<p>Code de vérification</p></div>
  </div>

  <div class="legal">
    <p>Bulletin de paie conforme à la législation algérienne en vigueur.</p>
    <p>Généré le ${new Date().toLocaleDateString('fr-DZ')} par ${c.name || 'Forsa Finance'}</p>
    <p><strong>Net à payer en lettres:</strong> ${numberToWords(p.netSalary)}</p>
  </div>
</div>
</body></html>`;
}
