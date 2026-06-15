'use client';

import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Upload, FileSpreadsheet, CheckCircle, AlertCircle, Download, Table2, Database, TrendingUp,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  getImportConfigs, parseCSV, parseExcelBinary, importData, guessDelimiter,
  type ImportConfig,
} from '@/lib/import-export';
import { exportToExcelSimple } from '@/lib/export-utils';
import { localDatabase } from '@/lib/database';

export default function ImportPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState('import');
  const [dragOver, setDragOver] = useState(false);
  const [selectedConfig, setSelectedConfig] = useState<string>('clients');
  const [preview, setPreview] = useState<{ headers: string[]; rows: string[][]; fileName: string } | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ imported: number; errors: string[]; skipped: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const configs = getImportConfigs();
  const selectedConf = configs.find(c => c.table === selectedConfig) || configs[0];

  const handleFile = async (file: File) => {
    setResult(null);
    try {
      const text = await file.text();
      const delim = guessDelimiter(text.slice(0, 1000));
      const lines = parseCSV(text.replace(new RegExp(delim === ';' ? ',' : ';', 'g'), ','));
      if (lines.length < 2) { toast({ variant: 'destructive', title: 'Fichier invalide', description: 'Minimum 1 ligne d\'en-tête + 1 donnée' }); return; }
      const headers = lines[0].map(h => h.toLowerCase().trim());
      const rows = lines.slice(1).filter(r => r.some(c => c.trim()));
      if (rows.length === 0) { toast({ variant: 'destructive', title: 'Aucune donnée' }); return; }
      setPreview({ headers, rows, fileName: file.name });
      toast({ title: `${rows.length} lignes chargées` });
    } catch { toast({ variant: 'destructive', title: 'Erreur lecture fichier' }); }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleImport = async () => {
    if (!preview) return;
    setImporting(true); setProgress(0);
    setTimeout(() => {
      try {
        const r = importData(selectedConf, preview.headers, preview.rows, (done, total) => setProgress(Math.round((done / total) * 100)));
        setResult(r);
        toast({ title: `${r.imported} enregistrement(s) importé(s)`, description: r.errors.length > 0 ? `${r.errors.length} erreur(s)` : 'Succès' });
      } catch (e: unknown) { toast({ variant: 'destructive', title: 'Erreur import', description: e instanceof Error ? e.message : 'Erreur inconnue' }); }
      finally { setImporting(false); }
    }, 100);
  };

  const handleExport = (table: string, label: string) => {
    const data = localDatabase.getTable(table);
    exportToExcelSimple(data, label.toLowerCase());
    toast({ title: `${label} exportés` });
  };

  const counts: Record<string, number> = {};
  for (const c of configs) counts[c.table] = localDatabase.getTable(c.table).length;

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Import / Export</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">Excel, CSV — Clients, Produits, Employés, Fournisseurs</p>
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {configs.map(c => (
          <div key={c.table} className="kpi-card cursor-pointer hover:border-primary/30" onClick={() => { setTab('import'); setSelectedConfig(c.table); }}>
            <div className="flex items-start justify-between mb-1"><span className="text-[10px] font-semibold text-muted-foreground uppercase">{c.label}</span><Database className="h-4 w-4 text-primary" /></div>
            <div className="text-lg font-bold">{counts[c.table] || 0}</div>
            <p className="text-[10px] text-muted-foreground">enregistrements</p>
          </div>
        ))}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-2 max-w-[300px]">
          <TabsTrigger value="import" className="text-xs"><Upload className="mr-1.5 h-3.5 w-3.5" />Import</TabsTrigger>
          <TabsTrigger value="export" className="text-xs"><Download className="mr-1.5 h-3.5 w-3.5" />Export</TabsTrigger>
        </TabsList>

        <TabsContent value="import" className="mt-4 space-y-4">
          <div className="flex gap-2 flex-wrap">
            {configs.map(c => (
              <Button key={c.table} variant={selectedConfig === c.table ? 'default' : 'outline'} size="sm" onClick={() => setSelectedConfig(c.table)} className="h-7 text-[10px] px-2.5">
                {c.label}
              </Button>
            ))}
          </div>

          {!preview ? (
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${dragOver ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border hover:border-primary/30'}`}
            >
              <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              <div className="flex flex-col items-center gap-3">
                <FileSpreadsheet className="h-10 w-10 text-muted-foreground/30" />
                <div><p className="text-sm font-medium">Déposez un fichier CSV ou Excel</p><p className="text-[11px] text-muted-foreground mt-0.5">ou cliquez pour parcourir</p></div>
                <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} className="h-7 text-[11px]">Choisir un fichier</Button>
              </div>
            </div>
          ) : (
            <Card>
              <CardHeader className="pb-2 px-4 pt-3 flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xs font-semibold uppercase">Aperçu</CardTitle>
                  <Badge variant="secondary" className="text-[9px] h-4">{preview.fileName}</Badge>
                  <Badge variant="outline" className="text-[9px] h-4">{preview.rows.length} lignes</Badge>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => { setPreview(null); setResult(null); }} className="h-6 text-[10px] px-2">Annuler</Button>
                  <Button size="sm" onClick={handleImport} disabled={importing} className="h-6 text-[10px] px-2">
                    {importing ? 'Import...' : `Importer ${preview.rows.length} lignes`}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-3 space-y-3">
                {importing && <Progress value={progress} className="h-1.5" />}
                {result && (
                  <Alert variant={result.errors.length > 0 ? 'destructive' : 'default'} className="py-2">
                    <AlertDescription className="text-xs flex items-center gap-2">
                      {result.imported > 0 ? <CheckCircle className="h-3.5 w-3.5 text-emerald-500" /> : <AlertCircle className="h-3.5 w-3.5" />}
                      {result.imported} importé(s), {result.skipped} ignoré(s)
                    </AlertDescription>
                  </Alert>
                )}
                <div className="overflow-x-auto max-h-[300px]">
                  <table className="w-full text-[10px]">
                    <thead><tr className="bg-muted/30">
                      {preview.headers.map((h, i) => <th key={i} className="text-left p-1.5 font-medium text-muted-foreground">{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {preview.rows.slice(0, 20).map((row, i) => (
                        <tr key={i} className="border-t border-border/20 hover:bg-muted/10">
                          {row.map((cell, j) => <td key={j} className="p-1.5 truncate max-w-[150px]">{cell}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {result && result.errors.length > 0 && (
                  <div className="max-h-[120px] overflow-y-auto space-y-0.5">
                    {result.errors.map((e, i) => (
                      <p key={i} className="text-[10px] text-destructive flex items-start gap-1">
                        <AlertCircle className="h-2.5 w-2.5 mt-0.5 shrink-0" />{e}
                      </p>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-1 px-4 pt-3"><CardTitle className="text-xs font-semibold uppercase">Format attendu</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 text-[11px]">
                {selectedConf && (
                  <>
                    <p className="text-muted-foreground">Colonnes reconnues pour <strong>{selectedConf.label}</strong> :</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(selectedConf.fieldLabels).map(([k, v]) => (
                        <Badge key={k} variant={selectedConf.requiredFields.includes(k) ? 'default' : 'secondary'} className="text-[9px] h-4 px-1.5">
                          {v}{selectedConf.requiredFields.includes(k) ? ' *' : ''}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1.5">* Champ requis · Séparateur: virgule ou point-virgule · UTF-8</p>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="export" className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {configs.map(c => (
              <Card key={c.table} className="cursor-pointer hover:border-primary/30 transition-colors" onClick={() => handleExport(c.table, c.label)}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/8"><Download className="h-4 w-4 text-primary" /></div>
                    <div>
                      <p className="text-sm font-medium">{c.label}</p>
                      <p className="text-[10px] text-muted-foreground">{counts[c.table] || 0} enr.</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
