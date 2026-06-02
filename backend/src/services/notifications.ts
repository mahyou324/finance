import { dispatchEvent } from './webhook';
import { sendEmail } from './email';
import { invoiceTemplate, payslipTemplate } from './email-templates';
import { getDatabase } from '../database';

const EVENT_MAP: Record<string, Record<string, string>> = {
  invoices: { insert: 'invoice.created', update: 'invoice.updated', delete: 'invoice.deleted' },
  employees: { insert: 'employee.created', update: 'employee.updated', delete: 'employee.deleted' },
  products: { insert: 'product.created', update: 'product.updated', delete: 'product.deleted' },
  clients: { insert: 'client.created', update: 'client.updated', delete: 'client.deleted' },
  payslips: { insert: 'payslip.created', update: '', delete: '' },
  stock_movements: { insert: '', update: '', delete: '' },
};

function getEventName(table: string, action: string): string {
  return EVENT_MAP[table]?.[action] || '';
}

function getClientEmail(clientId: string): string | null {
  try {
    const db = getDatabase();
    const client = db.prepare('SELECT email FROM clients WHERE id = ?').get(clientId) as any;
    return client?.email || null;
  } catch { return null; }
}

function getEmployeeEmail(employeeId: string): string | null {
  try {
    const db = getDatabase();
    const emp = db.prepare('SELECT email FROM employees WHERE id = ?').get(employeeId) as any;
    return emp?.email || null;
  } catch { return null; }
}

async function sendInvoiceEmail(invoice: any): Promise<void> {
  const clientEmail = invoice.client_email || getClientEmail(invoice.client_id);
  if (!clientEmail) return;

  await sendEmail({
    to: clientEmail,
    subject: `Facture ${invoice.number} — Forsa Finance`,
    html: invoiceTemplate(
      invoice.number,
      invoice.client_name || 'Client',
      `${(invoice.totalTTC || 0).toLocaleString()} DA`,
      invoice.due_date || '',
    ),
  });
}

async function sendPayslipEmail(payslip: any): Promise<void> {
  const empEmail = payslip.employee_email || getEmployeeEmail(payslip.employee_id);
  if (!empEmail) return;

  await sendEmail({
    to: empEmail,
    subject: `Fiche de paie ${payslip.period || ''} — Forsa Finance`,
    html: payslipTemplate(
      payslip.employee_name || 'Employé',
      payslip.period || '',
      `${(payslip.net_salary || 0).toLocaleString()} DA`,
    ),
  });
}

export async function fireNotifications(
  table: string,
  action: 'insert' | 'update' | 'delete',
  record: any,
  companyId: string,
): Promise<void> {
  const event = getEventName(table, action);
  if (!event && table !== 'invoices' && table !== 'payslips') return;

  if (event) {
    dispatchEvent(companyId, event, record).catch(() => {});
  }

  try {
    if (table === 'invoices' && action === 'insert') {
      await sendInvoiceEmail(record);
    }
    if (table === 'payslips' && action === 'insert') {
      await sendPayslipEmail(record);
    }
  } catch { /* email failure is non-blocking */ }
}
