import { Repository } from './repository';
import type { DatabaseRecord } from './storage/types';

export interface EmployeeRecord extends DatabaseRecord {
  employee_number: string;
  first_name: string;
  last_name: string;
  email: string;
  position: string;
  department: string;
  salary: number;
  status: 'active' | 'inactive' | 'suspended';
  company_id: string;
  nss?: string;
  is_deleted?: boolean;
  deleted_at?: string | null;
}

export interface InvoiceRecord extends DatabaseRecord {
  number: string;
  clientName: string;
  totalHT: number;
  totalTTC: number;
  status: string;
  issueDate: string;
  dueDate?: string;
  clientId?: string;
  is_deleted?: boolean;
}

export interface ProductRecord extends DatabaseRecord {
  name: string;
  price: number;
  quantity: number;
  category?: string;
  sku?: string;
  is_deleted?: boolean;
}

export interface ClientRecord extends DatabaseRecord {
  name: string;
  email: string;
  phone: string;
  company_id: string;
  is_deleted?: boolean;
}

export interface PayslipRecord extends DatabaseRecord {
  employee_id: string;
  month: number;
  year: number;
  gross_salary: number;
  net_salary: number;
  irg: number;
  cnas_employee: number;
  cnas_employer: number;
  is_deleted?: boolean;
}

export const employeeRepository = new Repository<EmployeeRecord>('employees');
export const invoiceRepository = new Repository<InvoiceRecord>('invoices');
export const productRepository = new Repository<ProductRecord>('products');
export const clientRepository = new Repository<ClientRecord>('clients');
export const payslipRepository = new Repository<PayslipRecord>('payslips');
