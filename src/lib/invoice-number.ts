export function generateInvoiceNumber(existingNumbers: string[], prefix: string = 'F'): string {
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const match = num.match(pattern);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (seq > maxSeq) maxSeq = seq;
    }
  }
  const next = (maxSeq + 1).toString().padStart(3, '0');
  return `${prefix}-${year}-${next}`;
}

export function generateCreditNoteNumber(existingNumbers: string[]): string {
  return generateInvoiceNumber(existingNumbers, 'A');
}
