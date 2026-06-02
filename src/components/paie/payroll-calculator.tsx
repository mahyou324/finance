'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Calculator, Printer, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { SEED_EMPLOYEES as staticEmployees } from '@/lib/seed-data';
import type { DataEmployee } from '@/types';
import { useAuth } from '@/components/providers/auth-provider';
import { localDatabase } from '@/lib/database';
import { Separator } from '@/components/ui/separator';
import { calculatePayroll, validatePayrollInput, verifyPayrollConsistency, type PayrollInput, type PayrollOutput } from '@/lib/payroll-calculations';
import { generatePrintablePayslipHTML } from './payslip-print-template';
import { logger } from '@/lib/logger';
import QRCode from 'qrcode';

const formSchema = z.object({
  employeeId: z.string().min(1, 'Veuillez sélectionner un employé'),
  basicSalary: z.coerce.number().min(20000, 'Le salaire de base doit être au moins égal au SNMG (20,000 DZD)'),
  workingDays: z.coerce.number().min(1).max(31),
  standardWorkingDays: z.coerce.number().min(1).max(31),
  overtimeHours: z.coerce.number().min(0).optional(),
  transportAllowance: z.coerce.number().min(0).optional(),
  mealAllowance: z.coerce.number().min(0).optional(),
  housingAllowance: z.coerce.number().min(0).optional(),
  familyAllowance: z.coerce.number().min(0).optional(),
  otherAllowance: z.coerce.number().min(0).optional(),
  unpaidDays: z.coerce.number().min(0).optional(),
  sickDays: z.coerce.number().min(0).optional(),
  nss: z.string().optional(),
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(new Date().getFullYear() + 1),
});

type FormValues = z.infer<typeof formSchema>;

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

function fmt(amount: number): string {
  return amount.toLocaleString('fr-DZ', { style: 'decimal', minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatCurrency(amount: number): string {
  return fmt(amount) + ' DZD';
}

const fallbackCompany = {
  name: 'Entreprise',
  address: '',
  phone: '',
  email: '',
  nif: '',
  rc: ''
};

interface PayrollCalculatorProps {
  selectedEmployee?: DataEmployee | null;
}

export function PayrollCalculator({ selectedEmployee: propSelectedEmployee }: PayrollCalculatorProps) {
  const { company: authCompany } = useAuth();
  const company = authCompany || fallbackCompany;
  const [payrollResult, setPayrollResult] = useState<PayrollOutput | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [employees, setEmployees] = useState<DataEmployee[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const { toast } = useToast();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      employeeId: propSelectedEmployee?.id?.toString() || '',
      basicSalary: propSelectedEmployee?.salary || 25000,
      workingDays: 22,
      standardWorkingDays: 22,
      overtimeHours: 0,
      transportAllowance: 3000,
      mealAllowance: 2000,
      housingAllowance: 0,
      familyAllowance: 1500,
      otherAllowance: 0,
      unpaidDays: 0,
      sickDays: 0,
      nss: '',
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
    },
  });

  useEffect(() => {
    try {
      setLoadingEmployees(true);
      const data = localDatabase.findAll('employees');
      const formatted = data.map((emp: any) => ({
        id: emp.id?.toString() || '',
        name: `${emp.first_name} ${emp.last_name}`,
        first_name: emp.first_name,
        last_name: emp.last_name,
        email: emp.email,
        role: emp.position || '',
        position: emp.position,
        department: emp.department,
        salary: emp.salary,
        hireDate: emp.hire_date,
        status: emp.status,
        avatar: 'https://placehold.co/100x100',
        nss: emp.nss || '',
      }));
      setEmployees(formatted.length > 0 ? formatted : staticEmployees);
    } catch {
      setEmployees(staticEmployees);
    } finally {
      setLoadingEmployees(false);
    }
  }, []);

  useEffect(() => {
    if (propSelectedEmployee) {
      form.setValue('employeeId', propSelectedEmployee.id?.toString() || '');
      form.setValue('basicSalary', propSelectedEmployee.salary || 0);
    }
  }, [propSelectedEmployee, form]);

  const onSubmit = async (values: FormValues) => {
    setIsCalculating(true);
    try {
      const input: PayrollInput = {
        employeeId: values.employeeId,
        basicSalary: values.basicSalary,
        workingDays: values.workingDays,
        standardWorkingDays: values.standardWorkingDays,
        overtimeHours: values.overtimeHours || 0,
        allowances: {
          transport: values.transportAllowance || 0,
          meal: values.mealAllowance || 0,
          housing: values.housingAllowance || 0,
          family: values.familyAllowance || 0,
          other: values.otherAllowance || 0,
        },
        absences: { unpaidDays: values.unpaidDays || 0, sickDays: values.sickDays || 0 },
        period: { month: values.month, year: values.year },
      };

      const validationErrors = validatePayrollInput(input);
      if (validationErrors.length > 0) {
        toast({ title: "Erreur de validation", description: validationErrors.join('. '), variant: "destructive" });
        return;
      }

      const employee = employees.find(e => e.id === values.employeeId);
      if (!employee) {
        toast({ title: "Erreur", description: "Employé non trouvé", variant: "destructive" });
        return;
      }

      const result = calculatePayroll(input, employee as any);

      const consistency = verifyPayrollConsistency(result);
      if (!consistency.valid) {
        logger.error('[PAIE] Incohérence détectée', { messages: consistency.messages });
      }

      setPayrollResult(result);
      toast({ title: "Calcul terminé", description: "Bulletin de paie généré avec succès." });
    } catch (error) {
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Une erreur est survenue lors du calcul.",
        variant: "destructive",
      });
    } finally {
      setIsCalculating(false);
    }
  };

  const handlePrint = async () => {
    if (!payrollResult) return;
    let qrUri: string | undefined;
    try {
      qrUri = await QRCode.toDataURL(`Paie-${payrollResult.employee.id}-${payrollResult.period.month}-${payrollResult.period.year}`, { width: 80, margin: 1 });
    } catch { /* QR non disponible */ }
    const w = window.open('', '_blank', 'width=800,height=600');
    if (!w) { toast({ title: "Erreur", description: "Veuillez autoriser les pop-ups pour imprimer", variant: "destructive" }); return; }
    w.document.write(generatePrintablePayslipHTML(payrollResult, company, qrUri));
    w.document.close();
    setTimeout(() => { try { w.print(); setTimeout(() => w.close(), 100); } catch { w.close(); } }, 500);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Calculateur de Paie</CardTitle>
          <CardDescription>Calculez les bulletins de paie conformément à la réglementation algérienne.</CardDescription>
          {propSelectedEmployee && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full" />
                <span className="text-sm font-medium text-blue-900">
                  {propSelectedEmployee.first_name} {propSelectedEmployee.last_name}
                </span>
              </div>
              <div className="text-xs text-blue-700 mt-1">
                {propSelectedEmployee.position} • Salaire : {propSelectedEmployee.salary?.toLocaleString('fr-DZ')} DZD
              </div>
            </div>
          )}
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <FormField control={form.control} name="employeeId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Employé</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Sélectionner un employé" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {loadingEmployees ? <SelectItem value="" disabled>Chargement...</SelectItem>
                          : employees.length === 0 ? <SelectItem value="" disabled>Aucun employé</SelectItem>
                          : employees.map(e => (
                            <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name} - {e.position}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="month" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mois</FormLabel>
                    <Select onValueChange={v => field.onChange(parseInt(v))} defaultValue={field.value?.toString()}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Mois" /></SelectTrigger></FormControl>
                      <SelectContent>{MONTHS.map((m, i) => (
                        <SelectItem key={i+1} value={(i+1).toString()}>{m}</SelectItem>
                      ))}</SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="year" render={({ field }) => (
                  <FormItem><FormLabel>Année</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="basicSalary" render={({ field }) => (
                  <FormItem><FormLabel>Salaire de base (DZD)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="workingDays" render={({ field }) => (
                  <FormItem><FormLabel>Jours travaillés</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="standardWorkingDays" render={({ field }) => (
                  <FormItem><FormLabel>Jours ouvrables</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="overtimeHours" render={({ field }) => (
                  <FormItem><FormLabel>Heures supplémentaires</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="transportAllowance" render={({ field }) => (
                  <FormItem><FormLabel>Transport (DZD)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="mealAllowance" render={({ field }) => (
                  <FormItem><FormLabel>Panier (DZD)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="housingAllowance" render={({ field }) => (
                  <FormItem><FormLabel>Logement (DZD)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="familyAllowance" render={({ field }) => (
                  <FormItem><FormLabel>Allocation familiale (DZD)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="otherAllowance" render={({ field }) => (
                  <FormItem><FormLabel>Autres indemnités (DZD)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="unpaidDays" render={({ field }) => (
                  <FormItem><FormLabel>Absences non payées</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="sickDays" render={({ field }) => (
                  <FormItem><FormLabel>Jours maladie</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="nss" render={({ field }) => (
                  <FormItem><FormLabel>N° Sécurité Sociale</FormLabel><FormControl><Input placeholder="123456789012345" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>

              <Button type="submit" disabled={isCalculating} className="w-full">
                {isCalculating ? <><Calculator className="mr-2 h-4 w-4 animate-spin" /> Calcul en cours...</>
                  : <><Calculator className="mr-2 h-4 w-4" /> Calculer la paie</>}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {payrollResult && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Détail de la Paie</CardTitle>
              <CardDescription>Calcul conforme à la réglementation algérienne</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handlePrint}><Printer className="mr-2 h-4 w-4" /> Imprimer</Button>
              <Button variant="outline" onClick={async () => {
                let qrUri: string | undefined;
                try { qrUri = await QRCode.toDataURL(`Paie-${payrollResult.employee.id}-${payrollResult.period.month}-${payrollResult.period.year}`, { width: 80, margin: 1 }); } catch {}
                const w = window.open('', '_blank');
                if (w) { w.document.write(generatePrintablePayslipHTML(payrollResult, company, qrUri)); w.document.close(); }
              }}><Download className="mr-2 h-4 w-4" /> Aperçu PDF</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold mb-3">INFORMATIONS EMPLOYÉ</h3>
                <div className="space-y-1 text-sm">
                  <p><span className="font-medium">Nom:</span> {payrollResult.employee.name}</p>
                  <p><span className="font-medium">Poste:</span> {payrollResult.employee.position}</p>
                  <p><span className="font-medium">N° SS:</span> {payrollResult.employee.nss || 'N/A'}</p>
                </div>
              </div>
              <div>
                <h3 className="font-semibold mb-3">PÉRIODE</h3>
                <div className="space-y-1 text-sm">
                  <p><span className="font-medium">Mois:</span> {MONTHS[payrollResult.period.month - 1]} {payrollResult.period.year}</p>
                  <p><span className="font-medium">Jours:</span> {payrollResult.period.workedDays}/{payrollResult.period.workingDays}</p>
                </div>
              </div>
            </div>

            <Separator />

            <div>
              <h3 className="font-semibold mb-3">GAINS</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Désignation</TableHead>
                    <TableHead className="text-right">Montant (DZD)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell>Salaire de base</TableCell><TableCell className="text-right">{formatCurrency(payrollResult.earnings.basicSalary)}</TableCell></TableRow>
                  {payrollResult.earnings.overtime > 0 && <TableRow><TableCell>Heures supplémentaires</TableCell><TableCell className="text-right">{formatCurrency(payrollResult.earnings.overtime)}</TableCell></TableRow>}
                  {payrollResult.earnings.allowances.transport > 0 && <TableRow><TableCell>Transport</TableCell><TableCell className="text-right">{formatCurrency(payrollResult.earnings.allowances.transport)}</TableCell></TableRow>}
                  {payrollResult.earnings.allowances.meal > 0 && <TableRow><TableCell>Panier</TableCell><TableCell className="text-right">{formatCurrency(payrollResult.earnings.allowances.meal)}</TableCell></TableRow>}
                  {payrollResult.earnings.allowances.housing > 0 && <TableRow><TableCell>Logement</TableCell><TableCell className="text-right">{formatCurrency(payrollResult.earnings.allowances.housing)}</TableCell></TableRow>}
                  {payrollResult.earnings.allowances.family > 0 && <TableRow><TableCell>Allocation familiale</TableCell><TableCell className="text-right">{formatCurrency(payrollResult.earnings.allowances.family)}</TableCell></TableRow>}
                  {payrollResult.earnings.allowances.other > 0 && <TableRow><TableCell>Autres</TableCell><TableCell className="text-right">{formatCurrency(payrollResult.earnings.allowances.other)}</TableCell></TableRow>}
                  <TableRow className="font-bold bg-blue-50"><TableCell>TOTAL GAINS</TableCell><TableCell className="text-right">{formatCurrency(payrollResult.earnings.grossSalary)}</TableCell></TableRow>
                </TableBody>
              </Table>
            </div>

            <div>
              <h3 className="font-semibold mb-3">RETENUES</h3>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Désignation</TableHead><TableHead className="text-right">Montant (DZD)</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow><TableCell>CNAS ({payrollResult.deductions.cnas.rate * 100}%)</TableCell><TableCell className="text-right">-{formatCurrency(payrollResult.deductions.cnas.employee)}</TableCell></TableRow>
                  <TableRow><TableCell>IRG ({payrollResult.deductions.irg.rate?.toFixed(1)}%)</TableCell><TableCell className="text-right">-{formatCurrency(payrollResult.deductions.irg.amount)}</TableCell></TableRow>
                  <TableRow className="font-bold bg-red-50"><TableCell>TOTAL RETENUES</TableCell><TableCell className="text-right">-{formatCurrency(payrollResult.deductions.totalDeductions)}</TableCell></TableRow>
                </TableBody>
              </Table>
            </div>

            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex justify-between items-center">
                <span className="text-lg font-bold text-green-800">NET À PAYER</span>
                <span className="text-2xl font-bold text-green-600">{formatCurrency(payrollResult.netSalary)}</span>
              </div>
            </div>

            <div className="bg-gray-50 border rounded-lg p-4 text-sm">
              <h4 className="font-semibold mb-2">Charges patronales</h4>
              <div className="grid grid-cols-2 gap-2">
                <span>CNAS Employeur (25%):</span><span className="text-right">{formatCurrency(payrollResult.employerCharges.cnas)}</span>
                <span>CACOBATPH (1.5%):</span><span className="text-right">{formatCurrency(payrollResult.employerCharges.cacobatph)}</span>
                <span className="font-bold">Coût total employeur:</span>
                <span className="text-right font-bold">{formatCurrency(payrollResult.totalCost)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
