import { localDatabase } from './database';

const TABLE = 'leave_requests';

export interface LeaveRequest {
  id: string; employee_id: string; employee_name: string;
  type: 'conge_paye' | 'conge_maladie' | 'conge_sans_solde' | 'conge_maternite' | 'autorisation';
  start_date: string; end_date: string; days: number;
  status: 'brouillon' | 'soumis' | 'valide' | 'refuse';
  reason: string; validated_by?: string;
  created_at: string; updated_at: string;
}

export const LEAVE_TYPES = [
  { value: 'conge_paye', label: 'Congé payé', default_days: 30 },
  { value: 'conge_maladie', label: 'Congé maladie', default_days: 15 },
  { value: 'conge_sans_solde', label: 'Congé sans solde', default_days: 0 },
  { value: 'conge_maternite', label: 'Congé maternité', default_days: 98 },
  { value: 'autorisation', label: 'Autorisation', default_days: 3 },
];

export function getLeaveRequests(): LeaveRequest[] {
  return localDatabase.getTable(TABLE) as LeaveRequest[];
}

export function createLeaveRequest(data: Partial<LeaveRequest>): LeaveRequest {
  const start = new Date(data.start_date!);
  const end = new Date(data.end_date!);
  const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const lr = { ...data, id: `leave-${Date.now()}`, days, status: 'soumis', created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as LeaveRequest;
  return localDatabase.insert(TABLE, lr as any) as LeaveRequest;
}

export function getEmployeeLeaveBalance(employeeId: string): Record<string, { total: number; used: number; remaining: number }> {
  const requests = getLeaveRequests().filter(r => r.employee_id === employeeId && r.status === 'valide');
  const balances: Record<string, { total: number; used: number; remaining: number }> = {};
  for (const lt of LEAVE_TYPES) {
    const used = requests.filter(r => r.type === lt.value).reduce((a, r) => a + r.days, 0);
    balances[lt.value] = { total: lt.default_days, used, remaining: Math.max(0, lt.default_days - used) };
  }
  return balances;
}
