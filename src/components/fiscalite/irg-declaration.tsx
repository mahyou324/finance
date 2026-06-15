'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Printer } from "lucide-react";
import { localDatabase } from '@/lib/database';
import { calculateIRG } from '@/lib/algeria-compliance';
import { formatCurrency } from '@/lib/currency';
import { useAuth } from '@/components/providers/auth-provider';

export function IrgDeclaration() {
  const { company } = useAuth();
  const c = company || { name: 'Entreprise', nif: '', rc: '' };
  const [data, setData] = useState<{ employee: string; grossSalary: number; irg: number }[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    setLoading(true);
    const employees = localDatabase.getTable('employees') as any[];
    if (employees.length === 0) {
      setData([]);
      setLoading(false);
      return;
    }
    const computed = employees.map((emp: any) => {
      const name = `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || emp.name || emp.employee;
      const salary = emp.salary || emp.grossSalary || 0;
      return { employee: name, grossSalary: salary, irg: calculateIRG(salary) };
    });
    setData(computed);
    setLoading(false);
    localDatabase.setTable('irg_declarations', computed as any);
  };

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('forsa-db-changed', handler);
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, []);

  const totalIRG = data.reduce((sum, item) => sum + item.irg, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Déclaration de l'IRG Salaires</CardTitle>
        <CardDescription>{c.name} | NIF: {c.nif} | RC: {c.rc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? (
          <p className="text-muted-foreground text-center py-8">Chargement...</p>
        ) : data.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">Aucun employé trouvé</p>
        ) : (
          <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Employé</TableHead>
                    <TableHead className="text-right">Salaire Brut (DZD)</TableHead>
                    <TableHead className="text-right">IRG Retenu (DZD)</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {data.map((item) => (
                    <TableRow key={item.employee}>
                        <TableCell className="font-medium">{item.employee}</TableCell>
                        <TableCell className="text-right font-mono">{formatCurrency(item.grossSalary)}</TableCell>
                        <TableCell className="text-right font-mono text-destructive">{formatCurrency(item.irg)}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
            <TableFooter>
                <TableRow>
                    <TableCell colSpan={2} className="font-bold text-lg">Total IRG à verser</TableCell>
                    <TableCell className="text-right font-bold font-mono text-lg">{formatCurrency(totalIRG)}</TableCell>
                </TableRow>
            </TableFooter>
          </Table>
        )}
      </CardContent>
       <CardFooter className="flex justify-end">
        <Button variant="outline" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" />
            Imprimer le récapitulatif
        </Button>
      </CardFooter>
    </Card>
  )
}
