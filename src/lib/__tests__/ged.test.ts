import { describe, it, expect, beforeEach } from 'vitest';
import {
  getAllDocuments, getDocumentsFiltered, getDocumentById, addDocument,
  deleteDocument, updateDocumentNotes, getAllCategories, getCategoryLabel,
  getCategoryColor, getDocumentsByReference, getStorageUsage,
} from '@/lib/ged';
import { localDatabase } from '@/lib/database';

beforeEach(() => { localStorage.clear(); });

describe('GED — Catégories', () => {
  it('getAllCategories retourne les catégories', () => {
    const cats = getAllCategories();
    expect(cats.length).toBeGreaterThan(0);
    expect(cats).toContain('facture');
  });

  it('getCategoryLabel retourne un label', () => {
    expect(getCategoryLabel('facture')).toBeTruthy();
    expect(getCategoryLabel('contrat')).toBeTruthy();
  });

  it('getCategoryColor retourne une couleur Tailwind', () => {
    expect(getCategoryColor('facture')).toContain('text-');
    expect(getCategoryColor('facture')).toContain('bg-');
  });
});

describe('GED — Documents CRUD', () => {
  const sampleDoc = {
    title: 'Facture Test',
    category: 'facture' as const,
    fileName: 'facture.pdf',
    fileType: 'application/pdf',
    dataUri: 'data:application/pdf;base64,test',
    fileSize: 1024,
    uploaderId: 'user1',
    uploaderName: 'User 1',
    tags: ['test'],
    notes: 'Test document',
    referenceTable: '',
    referenceId: '',
  };

  it('getAllDocuments retourne liste vide initialement', () => {
    expect(getAllDocuments()).toEqual([]);
  });

  it('addDocument crée un document', () => {
    const doc = addDocument(sampleDoc);
    expect(doc.id).toBeDefined();
    expect(doc.title).toBe('Facture Test');
    expect(doc.category).toBe('facture');
    expect(getAllDocuments()).toHaveLength(1);
  });

  it('getDocumentById retrouve par ID', () => {
    const doc = addDocument(sampleDoc);
    const found = getDocumentById(doc.id);
    expect(found?.title).toBe('Facture Test');
  });

  it('getDocumentById retourne undefined si inexistant', () => {
    expect(getDocumentById('invalid')).toBeUndefined();
  });

  it('getDocumentsFiltered filtre par catégorie', () => {
    addDocument(sampleDoc);
    addDocument({ ...sampleDoc, title: 'Contrat Test', category: 'contrat' });
    expect(getDocumentsFiltered({ category: 'facture' })).toHaveLength(1);
    expect(getDocumentsFiltered({ category: 'contrat' })).toHaveLength(1);
  });

  it('getDocumentsFiltered recherche par titre', () => {
    addDocument(sampleDoc);
    addDocument({ ...sampleDoc, title: 'Autre doc' });
    expect(getDocumentsFiltered({ search: 'Facture' })).toHaveLength(1);
  });

  it('getDocumentsFiltered limite les résultats', () => {
    addDocument(sampleDoc);
    addDocument({ ...sampleDoc, title: 'Doc 2' });
    addDocument({ ...sampleDoc, title: 'Doc 3' });
    expect(getDocumentsFiltered({ limit: 2 })).toHaveLength(2);
  });

  it('updateDocumentNotes modifie les notes', () => {
    const doc = addDocument(sampleDoc);
    const updated = updateDocumentNotes(doc.id, 'Nouvelles notes');
    expect(updated?.notes).toBe('Nouvelles notes');
  });

  it('deleteDocument supprime', () => {
    const doc = addDocument(sampleDoc);
    deleteDocument(doc.id, 'user1');
    expect(getAllDocuments()).toHaveLength(0);
  });

  it('getDocumentsByReference filtre par référence', () => {
    addDocument({ ...sampleDoc, referenceTable: 'invoices', referenceId: 'inv-1' });
    addDocument({ ...sampleDoc, referenceTable: 'invoices', referenceId: 'inv-1', title: 'Doc 2' });
    addDocument({ ...sampleDoc, referenceTable: 'invoices', referenceId: 'inv-2' });
    expect(getDocumentsByReference('invoices', 'inv-1')).toHaveLength(2);
  });

  it('getStorageUsage retourne des stats', () => {
    addDocument(sampleDoc);
    addDocument({ ...sampleDoc, fileSize: 2048 });
    const usage = getStorageUsage();
    expect(usage.fileCount).toBe(2);
    expect(usage.totalSize).toBeGreaterThanOrEqual(3072);
  });
});
