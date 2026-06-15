import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { store = {}; }),
    get length() { return Object.keys(store).length; },
    key: vi.fn((index: number) => Object.keys(store)[index] || null),
  };
})();
Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock });

// Mock crypto.getRandomValues
if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', {
    value: { getRandomValues: (arr: Uint32Array) => { for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 0xFFFFFFFF); } },
  });
}

// Mock window.dispatchEvent
if (typeof window !== 'undefined' && !window.dispatchEvent) {
  (window as any).dispatchEvent = vi.fn();
}

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { parseCSVStatement } from '@/lib/bank-import';
import {
  suggestMatches, startReconciliation, getReconciliationSessions,
  updateReconciliationSession, confirmMatch, removeMatch,
  finalizeReconciliation, generateReconciliationReport,
  deleteReconciliationSession,
} from '@/lib/rapprochement-bancaire';

describe('RapprochementBancaire', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  describe('parseCSVStatement', () => {
    it('parse un CSV valide', () => {
      const csv = 'date,libellé,montant\n01/01/2024,Virement client,150000\n05/01/2024,Facture électricité,-25000';
      const rows = parseCSVStatement(csv);
      expect(rows).toHaveLength(2);
      expect(rows[0].date).toBe('01/01/2024');
      expect(rows[0].label).toBe('Virement client');
      expect(rows[0].amount).toBe(150000);
    });

    it('retourne un tableau vide pour CSV vide', () => {
      expect(parseCSVStatement('')).toEqual([]);
    });

    it('gère les espaces et formatages divers', () => {
      const csv = 'date,libellé,montant\n 01/01/2024 , Virement , 150000.50 \n05/01/2024,Facture fournisseur,-25000.00';
      const rows = parseCSVStatement(csv);
      expect(rows).toHaveLength(2);
      expect(rows[0].label).toBe('Virement');
      expect(rows[0].amount).toBeCloseTo(150000.50, 1);
      expect(rows[1].label).toBe('Facture fournisseur');
      expect(rows[1].amount).toBe(-25000);
    });
  });

  describe('suggestMatches', () => {
    it('suggère des correspondances basées sur le montant', () => {
      const bankTxns = [{ date: '2024-01-01', label: 'Client Dupont facture', amount: 150000, reference: 'VIRE123' }];
      const entries = [
        { id: 'entry-1', description: 'Facture Dupont janvier', total_debit: 150000, total_credit: 0, date: '2024-01-02' },
        { id: 'entry-2', description: 'Achat fournisseur', total_debit: 50000, total_credit: 0, date: '2024-01-03' },
      ];
      const suggestions = suggestMatches(bankTxns, entries);
      expect(suggestions).toHaveLength(1);
      expect(suggestions[0].entryId).toBe('entry-1');
      expect(suggestions[0].score).toBeGreaterThanOrEqual(0.3);
    });

    it('retourne un tableau vide si aucune correspondance', () => {
      const bankTxns = [{ date: '2024-01-01', label: 'Inconnu', amount: 999999 }];
      const entries = [
        { id: 'entry-1', description: 'Facture', total_debit: 100, total_credit: 0, date: '2024-06-01' },
      ];
      expect(suggestMatches(bankTxns, entries)).toHaveLength(0);
    });
  });

  describe('startReconciliation', () => {
    it('crée une session de rapprochement', () => {
      // Préparer des données dans localStorage
      localStorageMock.setItem('forsa_finance_bank_accounts', JSON.stringify([
        { id: 'acc-1', name: 'Compte courant', account_number: '001', balance: 500000, is_active: true },
      ]));

      const bankRows = [
        { date: '2024-01-01', label: 'Virement', amount: 100000 },
      ];

      const session = startReconciliation('acc-1', bankRows);
      expect(session.accountId).toBe('acc-1');
      expect(session.accountName).toBe('Compte courant');
      expect(session.statut).toBe('en_cours');
      expect(session.transactions).toEqual([]);
    });
  });

  describe('Reconciliation CRUD', () => {
    it('getReconciliationSessions retourne les sessions', () => {
      const sessions = getReconciliationSessions();
      expect(Array.isArray(sessions)).toBe(true);
    });

    it('updateReconciliationSession modifie une session', () => {
      localStorageMock.setItem('forsa_reconciliation_sessions', JSON.stringify([
        { id: 'session-1', statut: 'en_cours', transactions: [] },
      ]));
      const ok = updateReconciliationSession('session-1', { statut: 'finalise' });
      expect(ok).toBe(true);
      const sessions = JSON.parse(localStorageMock.getItem('forsa_reconciliation_sessions')!);
      expect(sessions[0].statut).toBe('finalise');
    });

    it('deleteReconciliationSession supprime une session', () => {
      localStorageMock.setItem('forsa_reconciliation_sessions', JSON.stringify([
        { id: 'session-1' },
        { id: 'session-2' },
      ]));
      const ok = deleteReconciliationSession('session-1');
      expect(ok).toBe(true);
      const sessions = JSON.parse(localStorageMock.getItem('forsa_reconciliation_sessions')!);
      expect(sessions).toHaveLength(1);
      expect(sessions[0].id).toBe('session-2');
    });
  });

  describe('confirmMatch and removeMatch', () => {
    it('ajoute et retire une transaction rapprochée', () => {
      localStorageMock.setItem('forsa_reconciliation_sessions', JSON.stringify([
        {
          id: 'session-1',
          accountId: 'acc-1',
          accountName: 'Compte courant',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
          soldeBanque: 100000,
          soldeComptable: 100000,
          ecart: 0,
          statut: 'en_cours',
          transactions: [],
          importedAt: '2024-01-31',
        },
      ]));

      const bankRow = { date: '2024-01-01', label: 'Virement client', amount: 50000 };

      const ok = confirmMatch('session-1', bankRow, 'entry-1', 'Facture client', 50000, '2024-01-02');
      expect(ok).toBe(true);

      const sessions = JSON.parse(localStorageMock.getItem('forsa_reconciliation_sessions')!);
      expect(sessions[0].transactions).toHaveLength(1);
      expect(sessions[0].transactions[0].bankLabel).toBe('Virement client');

      const removed = removeMatch('session-1', sessions[0].transactions[0].id);
      expect(removed).toBe(true);
      const sessions2 = JSON.parse(localStorageMock.getItem('forsa_reconciliation_sessions')!);
      expect(sessions2[0].transactions).toHaveLength(0);
    });
  });

  describe('finalizeReconciliation', () => {
    it('finalise une session', () => {
      localStorageMock.setItem('forsa_reconciliation_sessions', JSON.stringify([
        { id: 'session-1', statut: 'en_cours', transactions: [{ id: 'tx-1' }] },
      ]));
      const ok = finalizeReconciliation('session-1');
      expect(ok).toBe(true);
      const sessions = JSON.parse(localStorageMock.getItem('forsa_reconciliation_sessions')!);
      expect(sessions[0].statut).toBe('finalise');
    });
  });

  describe('generateReconciliationReport', () => {
    it('génère un rapport texte', () => {
      const session = {
        id: 'session-1',
        accountId: 'acc-1',
        accountName: 'Compte courant',
        startDate: '2024-01-01',
        endDate: '2024-01-31',
        soldeBanque: 100000,
        soldeComptable: 100000,
        ecart: 0,
        statut: 'finalise' as const,
        transactions: [
          { id: 'tx-1', bankDate: '2024-01-01', bankLabel: 'Virement', bankAmount: 50000, entryLabel: 'Facture', confidence: 1, matchedAt: '', matchedBy: 'User' },
        ],
        importedAt: '2024-01-31',
      };
      const report = generateReconciliationReport(session);
      expect(report).toContain('RAPPROCHEMENT BANCAIRE');
      expect(report).toContain('Compte courant');
      expect(report).toContain('SOLDE BANQUE');
      expect(report).toContain('FINALISÉ');
    });
  });
});
