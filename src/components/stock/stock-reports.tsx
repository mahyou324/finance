
'use client';

import { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from '@/hooks/use-toast';
import { localDatabase } from '@/lib/database';
import { STOCK_CONFIG } from '@/lib/config';
import { BarChart, Download } from "lucide-react";

const formatCurrency = (amount: number) =>
  amount.toLocaleString('fr-DZ', { style: 'decimal', minimumFractionDigits: 2 }) + ' DZD';

function downloadCSV(filename: string, headers: string[], rows: string[][]) {
  const csvContent = [headers.join(','), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function StockReports() {
  const { toast } = useToast();
  const [generating, setGenerating] = useState<string | null>(null);

  const handleValuationReport = useCallback(() => {
    setGenerating('valuation');
    try {
      const products = localDatabase.getTable('products');
      const headers = ['Référence', 'Produit', 'Catégorie', 'Prix Unitaire HT', 'Quantité', 'Valeur Totale'];
      const rows = products.map(p => [
        p.sku, p.name, p.category,
        formatCurrency(p.price), String(p.quantity),
        formatCurrency(p.price * p.quantity),
      ]);
      downloadCSV('valorisation-stock.csv', headers, rows);
      toast({ title: 'Succès', description: 'Rapport de valorisation téléchargé.' });
    } catch {
      toast({ title: 'Erreur', description: 'Échec de la génération du rapport.', variant: 'destructive' });
    } finally {
      setGenerating(null);
    }
  }, [toast]);

  const handleMovementReport = useCallback(() => {
    setGenerating('movement');
    try {
      const movements = localDatabase.getTable('stock_movements');
      const headers = ['Date', 'Produit', 'Type', 'Quantité', 'Référence'];
      const rows = movements.map((m: any) => [
        new Date(m.created_at).toLocaleDateString('fr-FR'),
        m.product_name,
        m.movement_type,
        String(m.quantity),
        m.reference || '',
      ]);
      downloadCSV('historique-mouvements.csv', headers, rows);
      toast({ title: 'Succès', description: 'Rapport des mouvements téléchargé.' });
    } catch {
      toast({ title: 'Erreur', description: 'Échec de la génération du rapport.', variant: 'destructive' });
    } finally {
      setGenerating(null);
    }
  }, [toast]);

  const handleLowStockReport = useCallback(() => {
    setGenerating('lowstock');
    try {
      const products = localDatabase.getTable('products');
      const low = products.filter((p: any) => p.quantity > 0 && p.quantity < STOCK_CONFIG.LOW_STOCK_THRESHOLD);
      const headers = ['Référence', 'Produit', 'Catégorie', 'Quantité', 'Seuil'];
      const rows = low.map((p: any) => [p.sku, p.name, p.category, String(p.quantity), String(STOCK_CONFIG.LOW_STOCK_THRESHOLD)]);
      downloadCSV('alerte-stock-faible.csv', headers, rows);
      toast({ title: 'Succès', description: `Rapport téléchargé — ${low.length} article(s) sous le seuil.` });
    } catch {
      toast({ title: 'Erreur', description: 'Échec de la génération du rapport.', variant: 'destructive' });
    } finally {
      setGenerating(null);
    }
  }, [toast]);

  const reports = [
    { name: "Rapport de Valorisation du Stock", description: "Obtenez la valeur comptable de votre stock à une date donnée.", action: handleValuationReport, key: 'valuation' },
    { name: "Analyse des Ventes par Produit", description: "Identifiez vos produits les plus performants et les moins populaires.", action: handleMovementReport, key: 'movement' },
    { name: "Rapport sur le Faible Niveau de Stock", description: "Listez tous les articles qui nécessitent un réapprovisionnement.", action: handleLowStockReport, key: 'lowstock' },
    { name: "Historique des Mouvements par Article", description: "Suivez la traçabilité complète d'un produit spécifique.", action: handleMovementReport, key: 'movement' },
  ];

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {reports.map((report) => (
        <Card key={report.name}>
          <CardHeader>
            <BarChart className="h-8 w-8 text-muted-foreground mb-2" />
            <CardTitle>{report.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{report.description}</p>
          </CardContent>
          <CardContent>
            <Button onClick={report.action} disabled={generating === report.key}>
              <Download className="mr-2 h-4 w-4" />
              {generating === report.key ? 'Génération...' : 'Générer le rapport'}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
