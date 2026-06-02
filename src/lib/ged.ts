// GED — Gestion Électronique de Documents
import { logger } from './logger';
import { logAudit } from './audit-trail';

export type DocumentCategory = 'facture' | 'devis' | 'bon_commande' | 'contrat' | 'bulletin_paie' | 'declaration_fiscale' | 'rapport' | 'courrier' | 'pv_reunion' | 'autre';

export interface GEDDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  fileType: string;
  fileSize: number;
  dataUri: string;
  uploaderId: string;
  uploaderName: string;
  referenceId?: string;
  referenceTable?: string;
  tags: string[];
  ocrText?: string;
  ocrConfidence?: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

const GED_KEY = 'forsa_ged_documents';

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  facture: 'Facture', devis: 'Devis', bon_commande: 'Bon de commande', contrat: 'Contrat',
  bulletin_paie: 'Bulletin de paie', declaration_fiscale: 'Déclaration fiscale', rapport: 'Rapport',
  courrier: 'Courrier', pv_reunion: 'PV de réunion', autre: 'Autre',
};

const CATEGORY_COLORS: Record<DocumentCategory, string> = {
  facture: 'text-blue-500 bg-blue-500/10', devis: 'text-purple-500 bg-purple-500/10',
  bon_commande: 'text-amber-500 bg-amber-500/10', contrat: 'text-green-500 bg-green-500/10',
  bulletin_paie: 'text-pink-500 bg-pink-500/10', declaration_fiscale: 'text-orange-500 bg-orange-500/10',
  rapport: 'text-cyan-500 bg-cyan-500/10', courrier: 'text-gray-500 bg-gray-500/10',
  pv_reunion: 'text-indigo-500 bg-indigo-500/10', autre: 'text-slate-500 bg-slate-500/10',
};

export function getCategoryLabel(c: DocumentCategory): string { return CATEGORY_LABELS[c]; }
export function getCategoryColor(c: DocumentCategory): string { return CATEGORY_COLORS[c]; }
export function getAllCategories(): DocumentCategory[] { return Object.keys(CATEGORY_LABELS) as DocumentCategory[]; }

function genId(): string { return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

export function getAllDocuments(): GEDDocument[] {
  try { return JSON.parse(localStorage.getItem(GED_KEY) || '[]'); } catch { return []; }
}

export function getDocumentsFiltered(filters?: { category?: string; search?: string; limit?: number }): GEDDocument[] {
  let docs = getAllDocuments();
  if (filters?.category) docs = docs.filter(d => d.category === filters.category);
  if (filters?.search) { const q = filters.search.toLowerCase(); docs = docs.filter(d => d.title.toLowerCase().includes(q) || d.tags.some(t => t.toLowerCase().includes(q)) || d.notes.toLowerCase().includes(q)); }
  if (filters?.limit) docs = docs.slice(0, filters.limit);
  return docs;
}

export function getDocumentById(id: string): GEDDocument | undefined {
  return getAllDocuments().find(d => d.id === id);
}

export function addDocument(params: Omit<GEDDocument, 'id' | 'createdAt' | 'updatedAt'>): GEDDocument {
  const doc: GEDDocument = { ...params, id: genId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  const docs = getAllDocuments();
  docs.unshift(doc);
  localStorage.setItem(GED_KEY, JSON.stringify(docs));
  logAudit('create', 'ged_documents', doc.id, {}, params.uploaderId, params.uploaderName);
  logger.info(`[GED] Document ajouté: ${doc.title}`);
  return doc;
}

export function deleteDocument(id: string, userId: string): boolean {
  const docs = getAllDocuments();
  const idx = docs.findIndex(d => d.id === id);
  if (idx === -1) return false;
  const doc = docs[idx];
  docs.splice(idx, 1);
  localStorage.setItem(GED_KEY, JSON.stringify(docs));
  logAudit('delete', 'ged_documents', id, {}, userId, '');
  return true;
}

export function updateDocumentNotes(id: string, notes: string): GEDDocument | undefined {
  const docs = getAllDocuments();
  const idx = docs.findIndex(d => d.id === id);
  if (idx === -1) return undefined;
  docs[idx].notes = notes;
  docs[idx].updatedAt = new Date().toISOString();
  localStorage.setItem(GED_KEY, JSON.stringify(docs));
  return docs[idx];
}

// Taille maximale: 10MB
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_FILE_SIZE) { reject(new Error('Fichier trop volumineux (max 10MB)')); return; }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Erreur de lecture'));
    reader.readAsDataURL(file);
  });
}

export function getDocumentsByReference(table: string, refId: string): GEDDocument[] {
  return getAllDocuments().filter(d => d.referenceTable === table && d.referenceId === refId);
}

export function getStorageUsage(): { totalSize: number; fileCount: number } {
  const docs = getAllDocuments();
  return { totalSize: docs.reduce((s, d) => s + d.fileSize, 0), fileCount: docs.length };
}
