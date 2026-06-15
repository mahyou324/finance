'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import type { DataInvoice } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '../ui/separator';
import { Button } from '../ui/button';
import { Printer, Download } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import QRCode from 'qrcode';
import { formatCurrency } from '@/lib/currency';
import { useToast } from '@/hooks/use-toast';

import { downloadInvoicePDF, amountInWords } from '@/lib/invoice-pdf';

type InvoiceViewProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: DataInvoice;
};

export function InvoiceView({ open, onOpenChange, invoice }: InvoiceViewProps) {
  const { company } = useAuth();
  const c = useMemo(() => company || { name: 'Entreprise', address: '', nif: '', rc: '', ai: '', iban: '', bank: '', phone: '', email: '' }, [company]);
  const [qrUri, setQrUri] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) { setQrUri(''); return; }
    const isAvoir = (invoice as any).type === 'avoir';
    const isoDate = invoice.issueDate.split('T')[0];
    const qrData = [
      c.name || 'Entreprise',
      c.nif || '',
      c.rc || '',
      c.ai || '',
      (c as any).nis || '',
      invoice.number,
      isoDate,
      (invoice.totalHT || 0).toFixed(2),
      (invoice.totalTVA || 0).toFixed(2),
      (invoice.totalTTC || 0).toFixed(2),
      (invoice.timbre || 0).toFixed(2),
    ].join('|');
    const qrColor = isAvoir ? '#b45309' : '#1e40af';
    QRCode.toDataURL(qrData, { width: 80, margin: 1, color: { dark: qrColor, light: '#ffffff' } }).then(setQrUri).catch(() => {});
  }, [open, invoice, c]);

  const handleDownloadPDF = async () => {
    setPdfLoading(true);
    try {
      await downloadInvoicePDF(invoice, c);
    } catch (e) {
      toast({ title: 'Erreur PDF', description: 'Impossible de générer le PDF.', variant: 'destructive' });
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl p-0">
        <VisuallyHidden><DialogTitle>Facture {invoice.number}</DialogTitle></VisuallyHidden>
        <div className="p-8 space-y-8" id="invoice-print-area">
          {/* Header */}
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-white font-bold text-lg">
                  {c.name?.charAt(0) || 'E'}
                </div>
                <div>
                    <h1 className="text-2xl font-bold font-headline">{c.name || 'Entreprise'}</h1>
                    <p className="text-muted-foreground text-sm">{c.address || ''}</p>
                    <p className="text-muted-foreground text-xs">NIF: {c.nif || '—'} | RC: {c.rc || '—'} | AI: {c.ai || '—'}</p>
                    {c.iban && <p className="text-muted-foreground text-xs">IBAN: {c.iban}</p>}
                </div>
            </div>
            <div className="text-right">
              <h2 className={`text-3xl font-bold tracking-tight ${(invoice as any).type === 'avoir' ? 'text-amber-600' : 'text-primary'}`}>
                {(invoice as any).type === 'avoir' ? 'AVOIR' : 'FACTURE'}
              </h2>
              <p className="font-mono text-lg">{invoice.number}</p>
              {(invoice as any).originalInvoiceNumber && (
                <p className="font-mono text-xs text-muted-foreground">Facture d'origine: {(invoice as any).originalInvoiceNumber}</p>
              )}
              <p className="font-mono text-xs text-muted-foreground">{(invoice as any).currency || 'DZD'}</p>
            </div>
          </div>

          {/* Client & Dates Info */}
          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-1.5">
                <h3 className="font-semibold text-sm text-muted-foreground">CLIENT</h3>
                <Separator className="w-12" />
                <p className="font-bold">{invoice.clientName}</p>
                {invoice.clientAddress && <p className="text-sm text-muted-foreground">{invoice.clientAddress}</p>}
                {invoice.clientNif && <p className="text-sm text-muted-foreground">NIF: {invoice.clientNif}</p>}
            </div>
            <div className="space-y-1.5 text-right">
                <h3 className="font-semibold text-sm text-muted-foreground">RÉFÉRENCES</h3>
                <Separator className="ml-auto w-12" />
                <div className="grid grid-cols-2 gap-x-4 text-sm">
                    <span className="text-muted-foreground">Date d'émission:</span>
                    <span className="font-medium">{invoice.issueDate}</span>
                    <span className="text-muted-foreground">Date d'échéance:</span>
                    <span className="font-medium">{invoice.dueDate}</span>
                    <span className="text-muted-foreground">Statut:</span>
                    <span className="font-medium">{invoice.status}</span>
                </div>
            </div>
          </div>

          {/* Invoice Lines */}
          <Table>
            <TableHeader>
              <TableRow className="bg-primary/5">
                <TableHead className="w-1/2 font-semibold">Description</TableHead>
                <TableHead className="text-right font-semibold">Qté</TableHead>
                <TableHead className="text-right font-semibold">Prix U. HT</TableHead>
                <TableHead className="text-right font-semibold">TVA</TableHead>
                <TableHead className="text-right font-semibold">Total HT</TableHead>
                <TableHead className="text-right font-semibold">Total TTC</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(invoice.items || []).map((item: import('@/types').InvoiceLineItem, idx: number) => {
                const lineHT = item.quantity * item.unitPriceHT;
                const lineTTC = lineHT * (1 + item.tvaRate);
                return (
                <TableRow key={item.id || idx} className={idx % 2 === 0 ? 'bg-muted/10' : ''}>
                  <TableCell className="font-medium text-sm">{item.description}</TableCell>
                  <TableCell className="text-right font-mono text-sm">{item.quantity}</TableCell>
                  <TableCell className="text-right font-mono text-sm">{formatCurrency(item.unitPriceHT)}</TableCell>
                  <TableCell className="text-right font-mono text-sm">{item.tvaRate * 100}%</TableCell>
                  <TableCell className="text-right font-mono text-sm">{formatCurrency(lineHT)}</TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold">{formatCurrency(lineTTC)}</TableCell>
                </TableRow>
              )})}
            </TableBody>
          </Table>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full max-w-sm space-y-2">
                <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total HT</span>
                    <span className="font-mono">{formatCurrency(invoice.totalHT, (invoice as any).currency)}</span>
                </div>
                <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total TVA</span>
                    <span className="font-mono">{formatCurrency(invoice.totalTVA, (invoice as any).currency)}</span>
                </div>
                <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Timbre Fiscal</span>
                    <span className="font-mono">{formatCurrency(invoice.timbre, (invoice as any).currency)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-bold text-lg">
                    <span>Total TTC</span>
                    <span className="font-mono">{formatCurrency(invoice.totalTTC, (invoice as any).currency)}</span>
                </div>
            </div>
          </div>

          <Separator />
          {/* Footer */}
          <div className="flex justify-between items-end text-xs">
            <div className="space-y-1">
              <p className="italic text-muted-foreground">
                {(invoice as any).type === 'avoir'
                  ? `Arrêté l'avoir à la somme de : ${amountInWords(invoice.totalTTC)}`
                  : `Arrêtée la présente facture à la somme de : ${amountInWords(invoice.totalTTC)}`}
              </p>
              <div className="text-[10px] text-muted-foreground/70 space-y-0.5 mt-3">
                <p>Conformément à la Loi de Finances 2024.</p>
                <p>Délai de paiement : 30 jours à compter de la date d'émission.</p>
                <p>IBAN: {c.iban || '—'} | Banque: {c.bank || '—'}</p>
              </div>
            </div>
            {qrUri && (
              <div className="text-center">
                <img src={qrUri} alt="QR DGI" width={60} height={60} style={{ imageRendering: 'pixelated' }} />
                <p className="text-[8px] text-muted-foreground mt-0.5">Facture électronique DGI</p>
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="p-4 bg-muted/50 border-t flex gap-2">
          <Button variant="outline" onClick={handleDownloadPDF} disabled={pdfLoading}>
            <Download className="mr-2 h-4 w-4" />
            {pdfLoading ? 'Génération...' : 'Télécharger PDF'}
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" />
            Imprimer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
