'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Printer, Calculator } from "lucide-react";
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';
import { useAuth } from '@/components/providers/auth-provider';

export function TvaDeclaration() {
  const { company } = useAuth();
  const c = company || { name: 'Entreprise', nif: '', rc: '' };
  const { toast } = useToast();
  const [ca19, setCa19] = useState(0);
  const [ca9, setCa9] = useState(0);
  const [tvaBiens, setTvaBiens] = useState(0);
  const [tvaImmo, setTvaImmo] = useState(0);
  const [creditReport, setCreditReport] = useState(0);
  const [result, setResult] = useState<{
    collectee: number;
    deductibile: number;
    tvaDue: number;
    credit: number;
    period: string;
  } | null>(null);

  const now = new Date();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  useEffect(() => {
    const handler = () => {
      const saved = localDatabase.findById('tva_declarations', `tva-${period}`);
      if (saved) {
        setCa19(saved.ca19 || 0);
        setCa9(saved.ca9 || 0);
        setTvaBiens(saved.tvaBiens || 0);
        setTvaImmo(saved.tvaImmo || 0);
        setCreditReport(saved.creditReport || 0);
        if (saved.collectee !== undefined) {
          setResult({
            collectee: saved.collectee,
            deductibile: saved.deductibile,
            tvaDue: saved.tvaDue,
            credit: saved.credit,
            period: saved.period,
          });
        }
      }
    };
    window.addEventListener('forsa-db-changed', handler);
    handler();
    return () => window.removeEventListener('forsa-db-changed', handler);
  }, [period]);

  const handleCalculate = () => {
    const collectee = ca19 * 0.19 + ca9 * 0.09;
    const deductibile = tvaBiens + tvaImmo;
    const tvaDue = Math.max(0, collectee - deductibile - creditReport);
    const credit = Math.max(0, deductibile + creditReport - collectee);
    setResult({ collectee, deductibile, tvaDue, credit, period });
    toast({ title: 'TVA calculée', description: `TVA due: ${tvaDue.toLocaleString()} DZD` });
  };

  const handleSave = () => {
    if (!result) {
      handleCalculate();
      return;
    }
    localDatabase.insert('tva_declarations', {
      id: `tva-${period}`,
      period,
      ca19,
      ca9,
      tvaBiens,
      tvaImmo,
      creditReport,
      collectee: result.collectee,
      deductibile: result.deductibile,
      tvaDue: result.tvaDue,
      credit: result.credit,
      timestamp: new Date().toISOString(),
    });
    toast({ title: 'Déclaration sauvegardée', description: `Période ${period}` });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Déclaration de TVA</CardTitle>
        <CardDescription>{c.name} | NIF: {c.nif} | RC: {c.rc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4 rounded-lg border p-4">
            <h3 className="font-semibold">TVA Collectée (sur ventes)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="ca-19">Chiffre d'affaires à 19%</Label>
                    <Input id="ca-19" type="number" placeholder="0.00" value={ca19 || ''} onChange={e => setCa19(parseFloat(e.target.value) || 0)} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="ca-9">Chiffre d'affaires à 9%</Label>
                    <Input id="ca-9" type="number" placeholder="0.00" value={ca9 || ''} onChange={e => setCa9(parseFloat(e.target.value) || 0)} />
                </div>
            </div>
        </div>

         <div className="space-y-4 rounded-lg border p-4">
            <h3 className="font-semibold">TVA Déductible (sur achats)</h3>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="tva-biens-services">TVA sur biens et services</Label>
                    <Input id="tva-biens-services" type="number" placeholder="0.00" value={tvaBiens || ''} onChange={e => setTvaBiens(parseFloat(e.target.value) || 0)} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="tva-immo">TVA sur immobilisations</Label>
                    <Input id="tva-immo" type="number" placeholder="0.00" value={tvaImmo || ''} onChange={e => setTvaImmo(parseFloat(e.target.value) || 0)} />
                </div>
            </div>
            <div className="space-y-2 mt-4">
                <Label htmlFor="credit-report">Crédit de TVA du mois précédent</Label>
                <Input id="credit-report" type="number" placeholder="0.00" value={creditReport || ''} onChange={e => setCreditReport(parseFloat(e.target.value) || 0)} />
            </div>
        </div>

        {result && (
          <div className="rounded-lg border p-4 bg-muted/30 space-y-2">
            <h3 className="font-semibold">Résultat — Période {result.period}</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <span>TVA Collectée</span>
              <span className="text-right font-mono">{result.collectee.toLocaleString()} DZD</span>
              <span>TVA Déductible</span>
              <span className="text-right font-mono">{result.deductibile.toLocaleString()} DZD</span>
              <span className="font-semibold text-green-600">TVA Due</span>
              <span className="text-right font-mono font-semibold text-green-600">{result.tvaDue.toLocaleString()} DZD</span>
              {result.credit > 0 && (
                <>
                  <span className="text-blue-600">Crédit à reporter</span>
                  <span className="text-right font-mono text-blue-600">{result.credit.toLocaleString()} DZD</span>
                </>
              )}
            </div>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button onClick={handleCalculate}>
            <Calculator className="mr-2 h-4 w-4"/>
            Calculer la TVA
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleSave}>
            Enregistrer
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" />
            Imprimer
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}
