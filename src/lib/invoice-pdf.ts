import jsPDF from 'jspdf';
import type { DataInvoice, InvoiceLineItem } from '@/types';
import { COMPANY_CONFIG } from './config';
import QRCode from 'qrcode';

const FONT = 'helvetica';
const PRIMARY = '#1e40af';
const ACCENT = '#2563eb';
const AVOIR_PRIMARY = '#b45309';
const AVOIR_ACCENT = '#d97706';
const GRAY = '#6b7280';
const LIGHT = '#f1f5f9';
const BORDER = '#e2e8f0';

export function amountInWords(n: number): string {
  if (n === 0) return 'Zéro';
  const units = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  const tens = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingt', 'quatre-vingt-dix'];
  const convertBelow1000 = (k: number): string => {
    let result = '';
    if (k >= 100) { result += units[Math.floor(k / 100)] + ' cent '; k %= 100; }
    if (k >= 20) {
      const t = Math.floor(k / 10);
      const u = k % 10;
      if (t === 7 || t === 9) { result += tens[t - 1] + '-' + units[u + 10] + ' '; }
      else { result += tens[t] + (u > 0 ? '-' + units[u] : '') + ' '; }
    } else if (k > 0) { result += units[k] + ' '; }
    return result;
  };
  let words = '';
  let num = Math.floor(n);
  if (num >= 1000000) { const m = Math.floor(num / 1000000); words += convertBelow1000(m) + 'million '; num %= 1000000; }
  if (num >= 1000) { const th = Math.floor(num / 1000); words += convertBelow1000(th) + 'mille '; num %= 1000; }
  words += convertBelow1000(num);
  const cents = Math.round((n - Math.floor(n)) * 100);
  words += 'dinars algériens' + (cents > 0 ? ' et ' + cents + ' centimes' : '');
  return words.trim().replace(/\s+/g, ' ').replace(/un cent /g, 'cent ');
}

export async function generateInvoicePDF(invoice: DataInvoice, company?: Partial<typeof COMPANY_CONFIG>): Promise<Blob> {
  const c = { ...COMPANY_CONFIG, ...company };
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pw = 210;
  const margin = 15;
  const contentW = pw - margin * 2;
  let y = margin;

  // Primary header band
  const isAvoir = (invoice as any).type === 'avoir';
  const titleColor = isAvoir ? AVOIR_PRIMARY : PRIMARY;
  const accentColor = isAvoir ? AVOIR_ACCENT : ACCENT;
  pdf.setFillColor(isAvoir ? AVOIR_PRIMARY : PRIMARY);
  pdf.rect(0, 0, pw, 38, 'F');
  pdf.setTextColor('#ffffff');
  pdf.setFontSize(22);
  pdf.setFont(FONT, 'bold');
  pdf.text(c.name, margin, 16);
  pdf.setFontSize(8);
  pdf.setFont(FONT, 'normal');
  pdf.text(`NIF: ${c.nif || '—'}  |  RC: ${c.rc || '—'}  |  AI: ${c.ai || '—'}`, margin, 24);
  if (c.nis) { pdf.text(`NIS: ${c.nis}`, margin + 100, 24); }
  pdf.text(`${c.address}  |  Tel: ${c.phone || '—'}  |  Email: ${c.email || '—'}`, margin, 30);
  if (c.iban) { pdf.text(`IBAN: ${c.iban}  |  ${c.bank || ''}`, margin, 36); }

  y = 52;

  // Invoice title & number
  const titleText = isAvoir ? 'AVOIR' : 'FACTURE';
  pdf.setDrawColor(accentColor);
  pdf.setLineWidth(1.5);
  pdf.line(margin, y, margin + 50, y);
  y += 2;
  pdf.setTextColor(titleColor);
  pdf.setFontSize(24);
  pdf.setFont(FONT, 'bold');
  pdf.text(titleText, margin, y + 6);
  y += 14;

  // Invoice info + client side by side
  const leftX = margin;
  const rightX = pw / 2 + 5;

  // Right: Invoice meta
  pdf.setFontSize(9);
  pdf.setFont(FONT, 'bold');
  pdf.setTextColor(GRAY);
  pdf.text('RÉFÉRENCES', rightX, y - 2);
  pdf.setDrawColor(BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(rightX, y, rightX + 80, y);
  y += 5;

  pdf.setTextColor('#1e293b');
  const meta: [string, string][] = [
    [isAvoir ? 'N° Avoir' : 'N° Facture', invoice.number],
    ['Date d\'émission', invoice.issueDate],
    ['Date d\'échéance', invoice.dueDate],
    ['Devise', (invoice as any).currency || 'DZD'],
    ['Statut', invoice.status === 'Payée' ? 'Payée' : invoice.status === 'En attente' ? 'En attente' : 'En retard'],
  ];
  const refInvoice = (invoice as any).originalInvoiceNumber;
  if (isAvoir && refInvoice) {
    meta.splice(1, 0, ['Facture d\'origine', refInvoice]);
  }
  for (const [label, value] of meta) {
    pdf.setFont(FONT, 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(GRAY);
    pdf.text(label, rightX, y);
    pdf.setFont(FONT, 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor('#1e293b');
    pdf.text(value, rightX + 35, y);
    y += 4.5;
  }

  // Left: Client info
  y = 59;
  pdf.setFontSize(9);
  pdf.setFont(FONT, 'bold');
  pdf.setTextColor(GRAY);
  pdf.text('CLIENT', leftX, y - 2);
  pdf.setDrawColor(BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(leftX, y, leftX + 80, y);
  y += 5;
  pdf.setFontSize(11);
  pdf.setFont(FONT, 'bold');
  pdf.setTextColor('#1e293b');
  pdf.text(invoice.clientName, leftX, y);
  y += 5;
  pdf.setFontSize(8);
  pdf.setFont(FONT, 'normal');
  pdf.setTextColor(GRAY);
  if (invoice.clientAddress) { pdf.text(invoice.clientAddress, leftX, y); y += 4; }
  if (invoice.clientNif) { pdf.text(`NIF: ${invoice.clientNif}`, leftX, y); y += 4; }

  // Items table
  y = Math.max(y + 8, 100);
  const tableTop = y;
  pdf.setFillColor(PRIMARY);
  pdf.rect(margin, tableTop - 5, contentW, 6, 'F');
  pdf.setTextColor('#ffffff');
  pdf.setFontSize(8);
  pdf.setFont(FONT, 'bold');
  const cols = [
    { x: margin + 3, label: 'DESCRIPTION', w: 70 },
    { x: margin + 73, label: 'QTÉ', w: 15, align: 'right' as const },
    { x: margin + 88, label: 'PRIX UNIT. HT', w: 28, align: 'right' as const },
    { x: margin + 116, label: 'TVA', w: 16, align: 'right' as const },
    { x: margin + 132, label: 'TOTAL HT', w: 30, align: 'right' as const },
    { x: margin + 162, label: 'TOTAL TTC', w: 30, align: 'right' as const },
  ];
  for (const col of cols) {
    if (col.align === 'right') pdf.text(col.label, col.x + col.w, tableTop - 0.5, { align: 'right' });
    else pdf.text(col.label, col.x, tableTop - 0.5);
  }

  pdf.setFillColor(LIGHT);
  y = tableTop + 3;
  let rowNum = 0;
  for (const item of invoice.items) {
    const rowH = 7;
    if (rowNum % 2 === 0) { pdf.setFillColor(LIGHT); pdf.rect(margin, y - 1, contentW, rowH, 'F'); }
    pdf.setTextColor('#1e293b');
    pdf.setFont(FONT, 'normal');
    pdf.setFontSize(8);
    pdf.text(item.description, margin + 3, y + 3);
    pdf.text(item.quantity.toString(), margin + 73 + 15, y + 3, { align: 'right' });
    pdf.text(formatAmount(item.unitPriceHT), margin + 88 + 28, y + 3, { align: 'right' });
    pdf.text((item.tvaRate * 100) + '%', margin + 116 + 16, y + 3, { align: 'right' });
    const lineHT = item.quantity * item.unitPriceHT;
    pdf.text(formatAmount(lineHT), margin + 132 + 30, y + 3, { align: 'right' });
    pdf.setFont(FONT, 'bold');
    const lineTTC = lineHT * (1 + item.tvaRate);
    pdf.text(formatAmount(lineTTC), margin + 162 + 30, y + 3, { align: 'right' });
    y += rowH;
    rowNum++;
  }

  // Totals section
  y += 5;
  const totalX = pw / 2 + 5;
  pdf.setDrawColor(BORDER);
  pdf.setLineWidth(0.3);

  const totals: [string, string, boolean?][] = [
    ['Total HT', formatAmount(invoice.totalHT)],
    ['TVA ' + TAX_LABEL(invoice), formatAmount(invoice.totalTVA)],
    ['Timbre fiscal', formatAmount(invoice.timbre || 0)],
    ['Total TTC', formatAmount(invoice.totalTTC), true],
  ];
  for (const [label, value, isTotal] of totals) {
    if (isTotal) {
      pdf.setFillColor(PRIMARY);
      pdf.rect(totalX, y - 1, 85, 7, 'F');
      pdf.setTextColor('#ffffff');
      pdf.setFont(FONT, 'bold');
      pdf.setFontSize(11);
      pdf.text(label, totalX + 3, y + 4);
      pdf.text(value, totalX + 82, y + 4, { align: 'right' });
    } else {
      pdf.setTextColor('#1e293b');
      pdf.setFont(FONT, 'normal');
      pdf.setFontSize(9);
      pdf.text(label, totalX + 3, y + 3);
      pdf.text(value, totalX + 82, y + 3, { align: 'right' });
    }
    y += isTotal ? 9 : 5.5;
  }

  // Amount in words
  y += 4;
  pdf.setFontSize(8);
  pdf.setFont(FONT, 'italic');
  pdf.setTextColor(GRAY);
  const words = `Arrêté${isAvoir ? ' l\'' : 'e la présente '}${isAvoir ? 'avoir' : 'facture'} à la somme de : ${amountInWords(invoice.totalTTC)}`;
  const splitWords = pdf.splitTextToSize(words, contentW - 20);
  pdf.text(splitWords, margin, y);
  y += splitWords.length * 4 + 4;

  // Divider
  pdf.setDrawColor(BORDER);
  pdf.setLineWidth(0.5);
  pdf.line(margin, y, pw - margin, y);
  y += 6;

  // Payment info & QR code in a row
  const isoDate = invoice.issueDate.split('T')[0];
  const qrData = [
    c.name,
    c.nif || '',
    c.rc || '',
    c.ai || '',
    c.nis || '',
    invoice.number,
    isoDate,
    (invoice.totalHT || 0).toFixed(2),
    (invoice.totalTVA || 0).toFixed(2),
    (invoice.totalTTC || 0).toFixed(2),
    (invoice.timbre || 0).toFixed(2),
  ].join('|');
  const qrColor = isAvoir ? AVOIR_PRIMARY : PRIMARY;
  const qrUri = await QRCode.toDataURL(qrData, { width: 80, margin: 1, color: { dark: qrColor, light: '#ffffff' } });

  // Left: payment info
  pdf.setFont(FONT, 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(GRAY);
  pdf.text('INFORMATIONS DE PAIEMENT', margin, y);
  y += 4;
  pdf.setFont(FONT, 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor('#1e293b');
  const payInfo = [
    `IBAN: ${c.iban || '—'}`,
    `Banque: ${c.bank || '—'}`,
    `Mode de paiement: Virement bancaire / Chèque`,
    `Échéance: ${invoice.dueDate}`,
  ];
  for (const line of payInfo) { pdf.text(line, margin, y); y += 4; }

  // Right: QR code
  if (qrUri) {
    const qrY = y - payInfo.length * 4 - 2;
    pdf.addImage(qrUri, 'PNG', pw - margin - 42, qrY, 42, 42, undefined, 'FAST');
    pdf.setFontSize(6);
    pdf.setTextColor(GRAY);
    pdf.text('Facture électronique DGI', pw - margin - 42 + 42 / 2, qrY + 47, { align: 'center' });
  }

  y = Math.max(y + 10, 220);

  // Mentions légales
  pdf.setDrawColor(BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(margin, y, pw - margin, y);
  y += 3;
  pdf.setFont(FONT, 'italic');
  pdf.setFontSize(6.5);
  pdf.setTextColor(GRAY);
  const mentions = [
    'Conformément à la Loi de Finances 2024 et au décret exécutif n° 23-392 du 18 décembre 2023.',
    'TVA: Taux standard 19%, Taux réduit 9% conformément aux articles 92 à 96 du Code des Impôts Directs et Taxes Assimilées.',
    'Timbre fiscal: Application selon l\'article 390 du CIDTA - Loi de Finances 2024.',
    'Délai de paiement: 30 jours à compter de la date d\'émission conformément à la loi n° 18-11 du 2 juillet 2018.',
  ];
  for (const m of mentions) { pdf.text(m, margin, y); y += 3.5; }

  // Footer
  pdf.setFillColor('#f8fafc');
  pdf.rect(0, 287 - 12, pw, 12, 'F');
  pdf.setFont(FONT, 'normal');
  pdf.setFontSize(7);
  pdf.setTextColor(GRAY);
  pdf.text(`${c.name} - ${c.address || ''} - NIF: ${c.nif || '—'} - RC: ${c.rc || '—'}`, pw / 2, 287 - 4, { align: 'center' });

  return pdf.output('blob');
}

function formatAmount(amount: number): string {
  return amount.toLocaleString('fr-DZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' DA';
}

function TAX_LABEL(invoice: DataInvoice): string {
  const rates = [...new Set(invoice.items.map(i => i.tvaRate))];
  return rates.map(r => (r * 100) + '%').join(' + ');
}

export async function downloadInvoicePDF(invoice: DataInvoice, company?: Partial<typeof COMPANY_CONFIG>): Promise<void> {
  const blob = await generateInvoicePDF(invoice, company);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const prefix = (invoice as any).type === 'avoir' ? 'Avoir' : 'Facture';
  a.href = url;
  a.download = `${prefix}_${invoice.number.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
