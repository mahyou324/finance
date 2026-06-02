'use client';

import { useState, useRef } from 'react';
import { parseUpdateFile, applyTaxUpdate, getUpdateHistory, getCurrentConfig, generateExampleUpdateFile, validateUpdateFile, type TaxUpdatePayload, type UpdateResult } from '@/lib/update-system';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Upload, Download, RefreshCw, History, CheckCircle, XCircle, AlertTriangle, FileJson } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function MisesAJourPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UpdateResult | null>(null);
  const [preview, setPreview] = useState<TaxUpdatePayload | null>(null);
  const [currentConfig, setCurrentConfig] = useState(getCurrentConfig());
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const history = getUpdateHistory();

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setResult(null);
    try {
      const content = await validateUpdateFile(f);
      const parsed = parseUpdateFile(content);
      setPreview(parsed);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Fichier invalide', description: error });
      setPreview(null);
    }
  };

  const handleApply = async () => {
    if (!file || !preview) return;
    setLoading(true);
    try {
      const content = await validateUpdateFile(file);
      const parsed = parseUpdateFile(content);
      const res = applyTaxUpdate(parsed);
      setResult(res);
      setCurrentConfig(getCurrentConfig());
      if (res.success) {
        toast({ title: 'Mise à jour appliquée', description: `${res.applied.length} changements effectués` });
      } else {
        toast({ variant: 'destructive', title: 'Erreurs', description: res.errors.join(', ') });
      }
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erreur', description: error });
    } finally { setLoading(false); }
  };

  const handleDownloadExample = () => {
    const example = generateExampleUpdateFile();
    const blob = new Blob([JSON.stringify(example, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'forsa-tax-update-example.json'; a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Fichier exemple téléchargé' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold font-headline tracking-tight flex items-center gap-3">
          <RefreshCw className="h-8 w-8 text-primary" />
          Mises à Jour Fiscales Hors-Ligne
        </h1>
        <p className="text-muted-foreground mt-1">Importez des fichiers de configuration pour mettre à jour les taux et barèmes</p>
      </div>

      <Tabs defaultValue="import" className="w-full">
        <TabsList className="w-full justify-start border-b rounded-none bg-transparent h-auto p-0 mb-6">
          <TabsTrigger value="import" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-6 py-3 font-semibold">
            <Upload className="h-4 w-4 mr-2" /> Importer une mise à jour
          </TabsTrigger>
          <TabsTrigger value="history" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-6 py-3 font-semibold">
            <History className="h-4 w-4 mr-2" /> Historique
          </TabsTrigger>
          <TabsTrigger value="current" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-6 py-3 font-semibold">
            <FileJson className="h-4 w-4 mr-2" /> Configuration actuelle
          </TabsTrigger>
        </TabsList>

        <TabsContent value="import" className="space-y-4">
          <Card className="border-primary/10">
            <CardHeader>
              <CardTitle>Importer un fichier de mise à jour</CardTitle>
              <CardDescription>Format JSON avec les nouveaux taux (TVA, IRG, CNAS, etc.)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-3 items-center">
                <input ref={fileRef} type="file" accept=".json,.update" onChange={handleFileSelect} className="hidden" />
                <Button variant="outline" onClick={() => fileRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-2" /> Sélectionner un fichier
                </Button>
                <Button variant="ghost" onClick={handleDownloadExample}>
                  <Download className="h-4 w-4 mr-2" /> Télécharger un exemple
                </Button>
              </div>

              {file && (
                <div className="p-3 bg-muted/30 rounded-lg flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <FileJson className="h-4 w-4 text-primary" />
                    <span>{file.name}</span>
                    <span className="text-muted-foreground">({(file.size / 1024).toFixed(1)} KB)</span>
                  </div>
                  <Badge variant={preview ? 'default' : 'destructive'}>{preview ? 'Valide' : 'Invalide'}</Badge>
                </div>
              )}

              {preview && (
                <div className="space-y-3 p-4 border rounded-xl bg-muted/20">
                  <h3 className="font-bold text-sm">Aperçu de la mise à jour</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><span className="text-muted-foreground">Version:</span> <strong>{preview.version}</strong></div>
                    <div><span className="text-muted-foreground">Valide à partir du:</span> <strong>{preview.validFrom}</strong></div>
                    <div><span className="text-muted-foreground">Autorité:</span> <strong>{preview.authority}</strong></div>
                    <div><span className="text-muted-foreground">Description:</span> <strong>{preview.description}</strong></div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {preview.changes.tva && <Badge variant="outline">TVA: {(preview.changes.tva.standard! * 100).toFixed(0)}% / {(preview.changes.tva.reduced! * 100).toFixed(0)}%</Badge>}
                    {preview.changes.irg && <Badge variant="outline">IRG: seuil {preview.changes.irg.threshold?.toLocaleString()} DA, {preview.changes.irg.brackets?.length} tranches</Badge>}
                    {preview.changes.cnas && <Badge variant="outline">CNAS: {((preview.changes.cnas.employee || 0) * 100).toFixed(0)}% / {((preview.changes.cnas.employer || 0) * 100).toFixed(0)}%</Badge>}
                    {preview.changes.cacobatph && <Badge variant="outline">CACOBATPH: {(preview.changes.cacobatph * 100).toFixed(1)}%</Badge>}
                    {preview.changes.tap && <Badge variant="outline">TAP: {(preview.changes.tap * 100).toFixed(1)}%</Badge>}
                    {preview.changes.ibs && <Badge variant="outline">IBS: {(preview.changes.ibs * 100).toFixed(0)}%</Badge>}
                  </div>
                  <Button onClick={handleApply} disabled={loading} className="w-full">
                    {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                    Appliquer la mise à jour
                  </Button>
                </div>
              )}

              {result && (
                <div className={`p-4 rounded-xl border ${result.success ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                  <div className="flex items-center gap-2 font-bold text-sm mb-2">
                    {result.success ? <CheckCircle className="h-5 w-5 text-green-600" /> : <XCircle className="h-5 w-5 text-red-600" />}
                    {result.success ? 'Mise à jour appliquée avec succès' : 'Erreurs lors de l\'application'}
                  </div>
                  {result.applied.length > 0 && (
                    <ul className="text-xs space-y-1">
                      {result.applied.map((a, i) => <li key={i} className="text-green-700">✓ {a}</li>)}
                    </ul>
                  )}
                  {result.errors.length > 0 && (
                    <ul className="text-xs space-y-1 mt-1">
                      {result.errors.map((e, i) => <li key={i} className="text-red-700">✗ {e}</li>)}
                    </ul>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card className="border-primary/10">
            <CardHeader><CardTitle>Historique des mises à jour</CardTitle></CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground border border-dashed rounded-xl">
                  <RefreshCw className="h-8 w-8 mx-auto mb-3 opacity-30" />
                  <p>Aucune mise à jour appliquée</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Version</TableHead><TableHead>Date</TableHead><TableHead>Valide du</TableHead><TableHead>Autorité</TableHead><TableHead>Changements</TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((h, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-mono text-xs font-bold">{h.version}</TableCell>
                        <TableCell className="text-xs">{new Date(h.appliedAt).toLocaleDateString()}</TableCell>
                        <TableCell className="text-xs">{h.validFrom}</TableCell>
                        <TableCell className="text-xs">{h.authority}</TableCell>
                        <TableCell className="text-xs">{h.changes}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="current" className="space-y-4">
          <Card className="border-primary/10">
            <CardHeader><CardTitle>Configuration fiscale actuelle</CardTitle></CardHeader>
            <CardContent>
              {Object.keys(currentConfig).length === 0 ? (
                <div className="text-center py-12 text-muted-foreground border border-dashed rounded-xl">
                  <FileJson className="h-8 w-8 mx-auto mb-3 opacity-30" />
                  <p>Configuration par défaut active</p>
                </div>
              ) : (
                <pre className="text-xs bg-muted/30 p-4 rounded-xl overflow-x-auto max-h-96">
                  {JSON.stringify(currentConfig, null, 2)}
                </pre>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
