import { localDatabase } from './database';
import { TABLES } from './config';
import { logger } from './logger';
import { parseCSVStatement as _parseCSVStatement, type BankStatementRow as _BankStatementRow } from './bank-import';

export const parseCSVStatement = _parseCSVStatement;
export type BankStatementRow = _BankStatementRow;

export interface ReconciledTransaction {
  id: string;
  bankDate: string;
  bankLabel: string;
  bankAmount: number;
  bankReference?: string;
  entryId?: string;
  entryDate?: string;
  entryLabel?: string;
  entryAmount?: number;
  confidence: number;
  matchedAt: string;
  matchedBy: string;
}

export interface ReconciliationSession {
  id: string;
  accountId: string;
  accountName: string;
  startDate: string;
  endDate: string;
  soldeBanque: number;
  soldeComptable: number;
  ecart: number;
  statut: 'en_cours' | 'finalise';
  transactions: ReconciledTransaction[];
  importedAt: string;
}

export interface ReconciliationMatchSuggestion {
  bankIndex: number;
  entryId: string;
  entryLabel: string;
  entryAmount: number;
  entryDate: string;
  score: number;
}

export function getBankAccounts() {
  const accounts = localDatabase.getTable(TABLES.BANK_ACCOUNTS) as any[];
  return accounts.filter((a: any) => a.is_active !== false);
}

export function getBankTransactions(accountId: string) {
  const txns = localDatabase.getTable(TABLES.BANK_TRANSACTIONS) as any[];
  return txns.filter((t: any) => t.bank_account_id === accountId);
}

export function getJournalEntriesForReconciliation() {
  const entries = localDatabase.getTable(TABLES.JOURNAL_ENTRIES) as any[];
  return entries.filter((e: any) => e.status === 'posted');
}

export function suggestMatches(
  bankTxns: BankStatementRow[],
  journalEntries: any[],
  toleranceAmount: number = 0.02
): ReconciliationMatchSuggestion[] {
  const suggestions: ReconciliationMatchSuggestion[] = [];

  for (let bi = 0; bi < bankTxns.length; bi++) {
    const bank = bankTxns[bi];
    const candidates = journalEntries
      .map((entry, ei) => {
        const amountMatch = Math.abs(entry.total_debit - Math.abs(bank.amount)) <= toleranceAmount ||
          Math.abs(entry.total_credit - Math.abs(bank.amount)) <= toleranceAmount;
        if (!amountMatch) return null;

        const bankWords = (bank.label || '').toLowerCase().split(/\s+/).filter((w: string) => w.length > 2);
        const entryWords = (entry.description || '').toLowerCase().split(/\s+/).filter((w: string) => w.length > 2);
        const shared = bankWords.filter((w: string) => entryWords.includes(w)).length;
        const wordScore = bankWords.length > 0 ? shared / Math.max(bankWords.length, 1) : 0;

        const dateDist = bank.date && entry.date
          ? Math.abs(new Date(bank.date).getTime() - new Date(entry.date).getTime()) / (1000 * 60 * 60 * 24)
          : 999;
        const dateScore = dateDist <= 7 ? 0.3 : dateDist <= 30 ? 0.1 : 0;

        const refMatch = bank.reference && (entry.reference || entry.entry_number)
          ? (bank.reference === entry.reference || bank.reference === entry.entry_number ? 0.4 : 0)
          : 0;

        const score = Math.min(1, wordScore * 0.5 + dateScore + refMatch + 0.2);
        return { entryId: entry.id, entryLabel: entry.description, entryAmount: Math.abs(bank.amount), entryDate: entry.date, score: Math.round(score * 100) / 100, bankIndex: bi };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null && c.score >= 0.3);

    candidates.sort((a, b) => b.score - a.score);
    if (candidates.length > 0) {
      suggestions.push(candidates[0]);
    }
  }

  return suggestions;
}

export function startReconciliation(
  accountId: string,
  bankRows: BankStatementRow[]
): ReconciliationSession {
  const accounts = localDatabase.getTable(TABLES.BANK_ACCOUNTS) as any[];
  const account = accounts.find((a: any) => a.id === accountId);

  const soldeBanque = bankRows.reduce((s, r) => s + r.amount, 0);
  const journalEntries = getJournalEntriesForReconciliation();
  const soldeComptable = journalEntries.reduce((s, e) => s + (e.total_debit || 0) - (e.total_credit || 0), 0);

  const session: ReconciliationSession = {
    id: `rec-${Date.now()}`,
    accountId,
    accountName: account?.name || account?.account_number || accountId,
    startDate: bankRows.length > 0 ? bankRows[0].date : new Date().toISOString(),
    endDate: bankRows.length > 0 ? bankRows[bankRows.length - 1].date : new Date().toISOString(),
    soldeBanque,
    soldeComptable,
    ecart: soldeComptable - soldeBanque,
    statut: 'en_cours',
    transactions: [],
    importedAt: new Date().toISOString(),
  };

  const sessions = getReconciliationSessions();
  sessions.push(session);
  localStorage.setItem('forsa_reconciliation_sessions', JSON.stringify(sessions));

  logger.info(`Reconciliation started: ${account?.name || accountId}`);
  return session;
}

export function getReconciliationSessions(): ReconciliationSession[] {
  try {
    return JSON.parse(localStorage.getItem('forsa_reconciliation_sessions') || '[]');
  } catch {
    return [];
  }
}

export function getReconciliationSession(sessionId: string): ReconciliationSession | null {
  const sessions = getReconciliationSessions();
  return sessions.find((s: ReconciliationSession) => s.id === sessionId) || null;
}

export function updateReconciliationSession(sessionId: string, updates: Partial<ReconciliationSession>): boolean {
  const sessions = getReconciliationSessions();
  const idx = sessions.findIndex((s: ReconciliationSession) => s.id === sessionId);
  if (idx === -1) return false;
  sessions[idx] = { ...sessions[idx], ...updates };
  localStorage.setItem('forsa_reconciliation_sessions', JSON.stringify(sessions));
  return true;
}

export function confirmMatch(
  sessionId: string,
  bankRow: BankStatementRow,
  entryId?: string,
  entryLabel?: string,
  entryAmount?: number,
  entryDate?: string,
  matchedBy: string = 'Utilisateur'
): boolean {
  const sessions = getReconciliationSessions();
  const idx = sessions.findIndex((s: ReconciliationSession) => s.id === sessionId);
  if (idx === -1) return false;

  const txn: ReconciledTransaction = {
    id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    bankDate: bankRow.date,
    bankLabel: bankRow.label,
    bankAmount: bankRow.amount,
    bankReference: bankRow.reference,
    entryId,
    entryDate,
    entryLabel,
    entryAmount,
    confidence: entryId ? 1 : 0,
    matchedAt: new Date().toISOString(),
    matchedBy,
  };

  sessions[idx].transactions.push(txn);
  localStorage.setItem('forsa_reconciliation_sessions', JSON.stringify(sessions));
  return true;
}

export function removeMatch(sessionId: string, txnId: string): boolean {
  const sessions = getReconciliationSessions();
  const idx = sessions.findIndex((s: ReconciliationSession) => s.id === sessionId);
  if (idx === -1) return false;
  sessions[idx].transactions = sessions[idx].transactions.filter((t: ReconciledTransaction) => t.id !== txnId);
  localStorage.setItem('forsa_reconciliation_sessions', JSON.stringify(sessions));
  return true;
}

export function finalizeReconciliation(sessionId: string): boolean {
  return updateReconciliationSession(sessionId, { statut: 'finalise' });
}

export function generateReconciliationReport(session: ReconciliationSession): string {
  const lines: string[] = [];
  lines.push(`RAPPROCHEMENT BANCAIRE`);
  lines.push(`====================`);
  lines.push(`Compte: ${session.accountName}`);
  lines.push(`Période: ${new Date(session.startDate).toLocaleDateString('fr-FR')} — ${new Date(session.endDate).toLocaleDateString('fr-FR')}`);
  lines.push(`Importé le: ${new Date(session.importedAt).toLocaleDateString('fr-FR')}`);
  lines.push(``);
  lines.push(`SOLDE BANQUE: ${session.soldeBanque.toLocaleString()} DZD`);
  lines.push(`SOLDE COMPTABLE: ${session.soldeComptable.toLocaleString()} DZD`);
  lines.push(`ÉCART: ${session.ecart.toLocaleString()} DZD`);
  lines.push(`STATUT: ${session.statut === 'finalise' ? 'FINALISÉ' : 'EN COURS'}`);
  lines.push(``);
  lines.push(`TRANSACTIONS RAPPROCHÉES (${session.transactions.length})`);
  lines.push(`----------------------------------------------------------------`);
  lines.push(`Date | Libellé Banque | Montant | Correspondance | Score`);
  lines.push(`----------------------------------------------------------------`);

  session.transactions.forEach(t => {
    const matchInfo = t.entryLabel
      ? `${t.entryLabel.slice(0, 30)} (${(t.confidence * 100).toFixed(0)}%)`
      : 'NON RAPPROCHÉE';
    lines.push(`${t.bankDate} | ${t.bankLabel.slice(0, 25)} | ${t.bankAmount} | ${matchInfo}`);
  });

  lines.push(`----------------------------------------------------------------`);
  lines.push(`Rapport généré le ${new Date().toLocaleString('fr-FR')}`);
  lines.push(`--- Fin du rapport ---`);

  return lines.join('\n');
}

export function deleteReconciliationSession(sessionId: string): boolean {
  const sessions = getReconciliationSessions();
  const filtered = sessions.filter((s: ReconciliationSession) => s.id !== sessionId);
  if (filtered.length === sessions.length) return false;
  localStorage.setItem('forsa_reconciliation_sessions', JSON.stringify(filtered));
  return true;
}
