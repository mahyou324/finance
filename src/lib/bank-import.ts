export interface BankStatementRow {
  date: string;
  label: string;
  amount: number;
  reference?: string;
  balance?: number;
}

export function parseCSVStatement(csvText: string): BankStatementRow[] {
  const lines = csvText.split('\n').filter(l => l.trim());
  if (lines.length < 2) return [];
  const header = lines[0].toLowerCase();
  const dateIdx = header.includes('date') ? 0 : -1;
  const labelIdx = header.includes('label') || header.includes('libellé') || header.includes('description') ? 1 : -1;
  const amountIdx = header.includes('montant') || header.includes('amount') || header.includes('sum') ? 2 : -1;
  const refIdx = header.includes('ref') || header.includes('reference') ? 3 : -1;

  const rows: BankStatementRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map(c => c.trim().replace(/^"(.*)"$/, '$1'));
    if (cols.length < 2) continue;
    const date = dateIdx >= 0 ? cols[dateIdx] : cols[0];
    const label = labelIdx >= 0 ? cols[labelIdx] : cols[1];
    const amountStr = amountIdx >= 0 ? cols[amountIdx] : cols[cols.length - 1];
    const amount = parseFloat(amountStr.replace(/[^\d.,-]/g, '').replace(',', '.'));
    const reference = refIdx >= 0 ? cols[refIdx] : undefined;
    if (isNaN(amount) || !label) continue;
    rows.push({ date, label, amount, reference });
  }
  return rows;
}

export function matchTransactions(
  bankRows: BankStatementRow[],
  companyEntries: Array<{ date: string; label: string; amount: number; id: string }>,
  tolerance: number = 0.01
): Array<{ bank: BankStatementRow; match?: { id: string; label: string; confidence: number } }> {
  return bankRows.map(bank => {
    const candidates = companyEntries.filter(e => {
      const amountMatch = Math.abs(e.amount - bank.amount) <= tolerance;
      const labelWords = bank.label.toLowerCase().split(/\s+/);
      const entryWords = e.label.toLowerCase().split(/\s+/);
      const sharedWords = labelWords.filter(w => w.length > 3 && entryWords.includes(w));
      const wordMatch = sharedWords.length >= Math.min(2, labelWords.length);
      return amountMatch && wordMatch;
    });

    if (candidates.length === 0) return { bank };
    const best = candidates.reduce((a, b) => {
      const aWords = a.label.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      const bWords = b.label.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      const bankWords = bank.label.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      const aShared = aWords.filter(w => bankWords.includes(w)).length / Math.max(bankWords.length, 1);
      const bShared = bWords.filter(w => bankWords.includes(w)).length / Math.max(bankWords.length, 1);
      return aShared > bShared ? a : b;
    });
    const shared = best.label.toLowerCase().split(/\s+/).filter(w => w.length > 3 && bank.label.toLowerCase().includes(w)).length;
    const confidence = Math.min(1, shared / Math.max(bank.label.split(/\s+/).length, 1) * 2);
    return { bank, match: { id: best.id, label: best.label, confidence } };
  });
}

export function reconcileTransactions(
  accountId: string,
  matchedIds: string[]
): void {
  const key = 'forsa_bank_reconciliation';
  const existing: string[] = JSON.parse(localStorage.getItem(key) || '[]');
  const updated = [...new Set([...existing, ...matchedIds])];
  localStorage.setItem(key, JSON.stringify(updated));
  localStorage.setItem(`forsa_bank_reconciliation_${accountId}`, JSON.stringify({
    accountId,
    date: new Date().toISOString(),
    matchedCount: matchedIds.length,
  }));
  window.dispatchEvent(new CustomEvent('forsa-db-changed'));
}

export function getReconciliationHistory(accountId: string): any {
  try {
    return JSON.parse(localStorage.getItem(`forsa_bank_reconciliation_${accountId}`) || 'null');
  } catch {
    return null;
  }
}
