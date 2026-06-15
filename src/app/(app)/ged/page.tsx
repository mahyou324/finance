'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/components/providers/auth-provider';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, FileText, Search, Trash2, Eye, Tag, Database, ScanLine, FileImage, FileSpreadsheet } from 'lucide-react';
import { getAllDocuments, getDocumentsFiltered, addDocument, deleteDocument, updateDocumentNotes, getCategoryLabel, getCategoryColor, getAllCategories, fileToDataUri, MAX_FILE_SIZE, type GEDDocument, type DocumentCategory } from '@/lib/ged';
import { extractTextFromDataUri, analyzeDocumentText } from '@/lib/ocr-engine';


export default function GEDPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [documents, setDocuments] = useState<GEDDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showUpload, setShowUpload] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<GEDDocument | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadForm, setUploadForm] = useState({ title: '', category: 'autre' as DocumentCategory, notes: '', tags: '' });
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const refresh = useCallback(() => { setDocuments(getDocumentsFiltered({ search: search || undefined, category: categoryFilter && categoryFilter !== 'all' ? categoryFilter : undefined })); setLoading(false); }, [search, categoryFilter]);

  useEffect(() => { refresh(); const h = () => refresh(); window.addEventListener('forsa-db-changed', h); return () => window.removeEventListener('forsa-db-changed', h); }, [refresh]);

  const handleUpload = async () => {
    if (!uploadFile || !user) { toast({ variant: 'destructive', title: 'Erreur', description: 'Fichier requis' }); return; }
    if (uploadFile.size > MAX_FILE_SIZE) { toast({ variant: 'destructive', title: 'Fichier trop volumineux', description: 'Max 10MB' }); return; }
    setUploadProgress(10);
    try {
      const dataUri = await fileToDataUri(uploadFile);
      setUploadProgress(40);
      const doc = addDocument({
        title: uploadForm.title || uploadFile.name, category: uploadForm.category,
        fileName: uploadFile.name, fileType: uploadFile.type, fileSize: uploadFile.size,
        dataUri, uploaderId: user.id, uploaderName: `${user.first_name} ${user.last_name}`,
        tags: uploadForm.tags.split(',').map(t => t.trim()).filter(Boolean),
        notes: uploadForm.notes, ocrText: undefined, ocrConfidence: undefined,
      });
      setUploadProgress(70);
      // OCR en arrière-plan
      extractTextFromDataUri(dataUri).then(result => {
        if (result.text && result.text.length > 10) {
          const analysis = analyzeDocumentText(result.text);
          updateDocumentNotes(doc.id, `${doc.notes}\n\n[OCR] ${result.text.slice(0, 500)}${result.text.length > 500 ? '...' : ''}`);
          setDocuments(prev => prev.map(d => d.id === doc.id ? { ...d, ocrText: result.text, ocrConfidence: result.confidence, notes: d.notes } : d));
        }
      }).catch(() => {});
      setUploadProgress(100);
      setShowUpload(false); setUploadFile(null); setUploadForm({ title: '', category: 'autre', notes: '', tags: '' });
      refresh();
      toast({ title: 'Document ajouté', description: doc.title });
    } catch (e: unknown) { toast({ variant: 'destructive', title: 'Erreur', description: e instanceof Error ? e.message : 'Erreur inconnue' }); }
    finally { setUploadProgress(0); }
  };

  const runOcr = async (doc: GEDDocument) => {
    setOcrLoading(true);
    try {
      const result = await extractTextFromDataUri(doc.dataUri);
      const analysis = analyzeDocumentText(result.text);
      const newNotes = `${doc.notes}\n\n[OCR ${new Date().toLocaleDateString('fr-FR')}] Confiance: ${(result.confidence * 100).toFixed(0)}%\nDates: ${analysis.dates.join(', ') || '—'}\nMontants: ${analysis.montants.join(', ') || '—'}\nRéfs: ${analysis.invoiceRefs.join(', ') || '—'}`;
      updateDocumentNotes(doc.id, newNotes);
      refresh();
      toast({ title: 'OCR terminé', description: `${analysis.documentType || 'Document'} détecté` });
    } catch (e: unknown) { toast({ variant: 'destructive', title: 'Erreur OCR', description: e instanceof Error ? e.message : 'Erreur inconnue' }); }
    finally { setOcrLoading(false); }
  };

  const handleDelete = (id: string) => {
    if (!user) return;
    deleteDocument(id, user.id);
    refresh();
    setSelectedDoc(null);
    toast({ title: 'Document supprimé' });
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-3xl font-bold font-headline tracking-tight">GED</h1><p className="text-muted-foreground text-sm">Gestion Électronique de Documents</p></div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}><Upload className="h-4 w-4 mr-2" />Importer</Button>
          <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.txt,.csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) { setUploadFile(f); setShowUpload(true); e.target.value = ''; } }} />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-2xl font-bold font-headline">{documents.length}</p><p className="text-[10px] text-muted-foreground">Documents</p></CardContent></Card>
        <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-2xl font-bold font-headline">{[...new Set(documents.map(d => d.category))].length}</p><p className="text-[10px] text-muted-foreground">Catégories</p></CardContent></Card>
        <Card className="border-primary/10"><CardContent className="p-3 text-center"><p className="text-2xl font-bold font-headline">{(documents.reduce((s, d) => s + d.fileSize, 0) / 1048576).toFixed(1)}MB</p><p className="text-[10px] text-muted-foreground">Stockage</p></CardContent></Card>
      </div>

      {/* Filters */}
      <div className="flex gap-2">
        <div className="flex-1"><Input placeholder="Rechercher..." className="h-9 text-xs" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <Select value={categoryFilter} onValueChange={v => setCategoryFilter(v)}><SelectTrigger className="h-9 w-36 text-xs"><SelectValue placeholder="Catégorie" /></SelectTrigger><SelectContent><SelectItem value="all">Toutes</SelectItem>{getAllCategories().map(c => <SelectItem key={c} value={c}>{getCategoryLabel(c)}</SelectItem>)}</SelectContent></Select>
        <Button variant="outline" size="sm" onClick={() => { setSearch(''); setCategoryFilter('all'); }}>Réinitialiser</Button>
      </div>

      {/* Document Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {documents.length === 0 ? (
          <Card className="col-span-full"><CardContent className="p-8 text-center text-xs text-muted-foreground"><FileText className="h-10 w-10 mx-auto mb-2 opacity-30" />Aucun document</CardContent></Card>
        ) : documents.map(doc => (
          <Card key={doc.id} className="border-primary/10 cursor-pointer hover:bg-muted/20 transition-colors" onClick={() => setSelectedDoc(doc)}>
            <CardContent className="p-3">
              <div className="flex items-start gap-2 mb-2">
                <div className="p-1.5 rounded bg-muted/30 shrink-0"><FileText className="h-4 w-4 text-primary" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{doc.title}</p>
                  <p className="text-[9px] text-muted-foreground">{doc.fileName} · {(doc.fileSize / 1024).toFixed(0)}KB</p>
                </div>
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <Badge className={getCategoryColor(doc.category) + ' text-[8px]'}>{getCategoryLabel(doc.category)}</Badge>
                {doc.ocrConfidence !== undefined && doc.ocrConfidence > 0 && <Badge variant="outline" className="text-[8px]">OCR</Badge>}
                <span className="text-[8px] text-muted-foreground ml-auto">{new Date(doc.createdAt).toLocaleDateString('fr-FR')}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Upload Dialog */}
      <Dialog open={showUpload} onOpenChange={setShowUpload}>
        <DialogContent><DialogHeader><DialogTitle>Importer un Document</DialogTitle><DialogDescription>{uploadFile?.name}</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-xs">Titre</Label><Input className="h-9 text-xs" value={uploadForm.title} onChange={e => setUploadForm({ ...uploadForm, title: e.target.value })} placeholder={uploadFile?.name || ''} /></div>
            <div><Label className="text-xs">Catégorie</Label><Select value={uploadForm.category} onValueChange={(v: DocumentCategory) => setUploadForm({ ...uploadForm, category: v })}><SelectTrigger className="h-9"><SelectValue placeholder="Sélectionner..." /></SelectTrigger><SelectContent>{getAllCategories().map(c => <SelectItem key={c} value={c}>{getCategoryLabel(c)}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-xs">Tags (séparés par des virgules)</Label><Input className="h-9 text-xs" value={uploadForm.tags} onChange={e => setUploadForm({ ...uploadForm, tags: e.target.value })} /></div>
            <div><Label className="text-xs">Notes</Label><Textarea className="text-xs" value={uploadForm.notes} onChange={e => setUploadForm({ ...uploadForm, notes: e.target.value })} /></div>
            {uploadProgress > 0 && <Progress value={uploadProgress} className="h-1" />}
          </div>
          <DialogFooter><Button size="sm" onClick={handleUpload} disabled={!uploadFile || uploadProgress > 0}><Upload className="h-3 w-3 mr-1" />Importer</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={!!selectedDoc} onOpenChange={v => { if (!v) setSelectedDoc(null); }}>
        {selectedDoc && <DialogContent className="max-w-2xl max-h-[80vh]"><DialogHeader><DialogTitle className="flex items-center gap-2">{selectedDoc.title}<Badge className={getCategoryColor(selectedDoc.category) + ' text-[9px]'}>{getCategoryLabel(selectedDoc.category)}</Badge></DialogTitle></DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-3 text-xs p-1">
              <div className="grid grid-cols-2 gap-2">
                <div><span className="text-muted-foreground">Fichier:</span> {selectedDoc.fileName}</div>
                <div><span className="text-muted-foreground">Taille:</span> {(selectedDoc.fileSize / 1024).toFixed(0)} KB</div>
                <div><span className="text-muted-foreground">Uploadé par:</span> {selectedDoc.uploaderName}</div>
                <div><span className="text-muted-foreground">Date:</span> {new Date(selectedDoc.createdAt).toLocaleString('fr-FR')}</div>
                {selectedDoc.tags.length > 0 && <div className="col-span-2"><span className="text-muted-foreground">Tags:</span> {selectedDoc.tags.map(t => <Badge key={t} variant="outline" className="text-[8px] mr-1">{t}</Badge>)}</div>}
              </div>

              {/* Preview */}
              {selectedDoc.fileType.startsWith('image/') ? (
                <div className="border rounded p-2 bg-muted/10"><img src={selectedDoc.dataUri} alt={selectedDoc.title} className="max-h-[300px] mx-auto object-contain" /></div>
              ) : selectedDoc.fileType === 'application/pdf' ? (
                <div className="border rounded p-4 text-center text-muted-foreground"><FileText className="h-8 w-8 mx-auto mb-1 opacity-50" /><p className="text-[10px]">Aperçu PDF — Ouvrir pour visualiser</p></div>
              ) : (
                <div className="border rounded p-2 bg-muted/10 text-[9px] font-mono max-h-[200px] overflow-auto whitespace-pre-wrap">{atob(selectedDoc.dataUri.split(',')[1] || '').slice(0, 1000)}</div>
              )}

              {selectedDoc.notes && <div><span className="text-muted-foreground">Notes:</span><p className="mt-0.5 text-[9px] bg-muted/20 rounded p-2">{selectedDoc.notes}</p></div>}

              {/* OCR Results */}
              {selectedDoc.ocrText && (
                <div><span className="text-muted-foreground">Texte OCR:</span><p className="mt-0.5 text-[9px] bg-amber-500/5 border border-amber-500/10 rounded p-2 max-h-[150px] overflow-auto">{selectedDoc.ocrText.slice(0, 1000)}</p></div>
              )}
              {selectedDoc.ocrConfidence !== undefined && <div><span className="text-muted-foreground">Confiance OCR:</span> {(selectedDoc.ocrConfidence * 100).toFixed(0)}%</div>}
            </div>
          </ScrollArea>
          <div className="flex gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => runOcr(selectedDoc)} disabled={ocrLoading}><ScanLine className="h-3 w-3 mr-1" />{ocrLoading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}Analyser OCR</Button>
            <Button variant="outline" size="sm" onClick={() => { const url = URL.createObjectURL(dataUriToBlob(selectedDoc.dataUri)); window.open(url, '_blank'); }}><Eye className="h-3 w-3 mr-1" />Ouvrir</Button>
            <Button variant="destructive" size="sm" className="ml-auto" onClick={() => handleDelete(selectedDoc.id)}><Trash2 className="h-3 w-3 mr-1" />Supprimer</Button>
          </div>
        </DialogContent>}
      </Dialog>
    </div>
  );
}

function dataUriToBlob(dataUri: string): Blob {
  const parts = dataUri.split(',');
  const mime = parts[0].match(/:(.*?);/)?.[1] || 'application/octet-stream';
  const bytes = atob(parts[1]);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
