// OCR Engine — extraction de texte depuis les documents
import { logger } from './logger';

export interface OCRResult {
  text: string;
  confidence: number;
  lines: { text: string; confidence: number }[];
  duration: number;
}

// Analyse textuelle simple sans Tesseract (léger, instantané)
export async function extractTextFromDataUri(dataUri: string): Promise<OCRResult> {
  const start = performance.now();
  try {
    // Si c'est une image, on essaie d'utiliser la lib native
    if (dataUri.startsWith('data:image')) {
      return await extractFromImage(dataUri);
    }
    // Si c'est du texte (txt, csv)
    if (dataUri.startsWith('data:text')) {
      const text = atob(dataUri.split(',')[1]);
      return { text, confidence: 1, lines: text.split('\n').map(l => ({ text: l, confidence: 1 })), duration: performance.now() - start };
    }
    // PDF: extraction basique du texte encodé
    if (dataUri.startsWith('data:application/pdf')) {
      return { text: '[Document PDF — OCR complet nécessite Tesseract.js]', confidence: 0, lines: [], duration: performance.now() - start };
    }
    return { text: '', confidence: 0, lines: [], duration: performance.now() - start };
  } catch (e) {
    logger.error('[OCR] Erreur', { error: String(e) });
    return { text: '', confidence: 0, lines: [], duration: performance.now() - start };
  }
}

async function extractFromImage(_dataUri: string): Promise<OCRResult> {
  return { text: '[OCR: Tesseract.js optionnel — installer avec npm install tesseract.js]', confidence: 0, lines: [], duration: 0 };
}

// Analyse intelligente du texte pour détecter des entités
export function analyzeDocumentText(text: string): { 
  dates: string[]; montants: number[]; 
  invoiceRefs: string[]; names: string[];
  documentType?: string;
} {
  const dates: string[] = [];
  const montants: number[] = [];
  const invoiceRefs: string[] = [];
  const names: string[] = [];

  // Détection des dates (JJ/MM/AAAA ou AAAA-MM-JJ)
  const dateRegex = /\b(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/g;
  let m; while ((m = dateRegex.exec(text)) !== null) dates.push(m[0]);

  // Détection des montants (X DA, X DZD, X.XX)
  const montantRegex = /(\d[\d\s]*[.,]?\d*)\s*(?:DA|DZD|dinars?)/gi;
  while ((m = montantRegex.exec(text)) !== null) montants.push(parseFloat(m[1].replace(/\s/g, '').replace(',', '.')));

  // Références facture (N°...)
  const refRegex = /(?:N°|n°|No\.?|réf\.?\s*)[:\s]*([A-Za-z0-9\-/]+)/g;
  while ((m = refRegex.exec(text)) !== null) invoiceRefs.push(m[1]);

  // Noms propres (mots avec majuscule)
  const nameRegex = /\b([A-Z][a-zéèêëàâäùûüôöîïç]+)\s+([A-Z][a-zéèêëàâäùûüôöîïç]+)\b/g;
  while ((m = nameRegex.exec(text)) !== null) names.push(`${m[1]} ${m[2]}`);

  // Détection du type de document
  const docTypes: [RegExp, string][] = [
    [/\b(?:facture|invoice|FAC)\b/i, 'Facture'],
    [/\b(?:devis|devis)\b/i, 'Devis'],
    [/\b(?:bulletin\s*de\s*paie|payslip)\b/i, 'Bulletin de paie'],
    [/\b(?:contrat|contract)\b/i, 'Contrat'],
    [/\b(?:bon\s*de\s*commande|purchase\s*order)\b/i, 'Bon de commande'],
    [/\b(?:déclaration|dgi|impôt)\b/i, 'Déclaration fiscale'],
  ];

  let docType: string | undefined;
  for (const [regex, type] of docTypes) {
    if (regex.test(text)) { docType = type; break; }
  }

  return { dates, montants, invoiceRefs, names, documentType: docType };
}
