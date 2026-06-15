'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ShoppingCart, Plus, Minus, Trash2, Printer, DollarSign, CreditCard, Banknote, ChevronRight,
  Search, Receipt, History, BarChart3, LogOut, X, TrendingUp, Wallet,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { exportToExcelSimple } from '@/lib/export-utils';
import { TAX_CONFIG } from '@/lib/config';
import {
  getPOSProducts, getTickets, getSessions, getActiveSession, getTodaySales, getDailySummary, getWeeklyReport,
  createTicket, openSession, closeSession,
  type POSProduct, type POSCartItem, type POSTicket, type POSSession,
} from '@/lib/pos';

function fm(v: number) { return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(v); }

type PaymentMethod = 'especes' | 'carte' | 'cheque' | 'virement';
const PAYMENT_LABELS: Record<PaymentMethod, string> = { especes: 'Espèces', carte: 'Carte', cheque: 'Chèque', virement: 'Virement' };
const PAYMENT_ICONS: Record<PaymentMethod, any> = { especes: Banknote, carte: CreditCard, cheque: Receipt, virement: DollarSign };

export default function PosPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<POSProduct[]>([]);
  const [cart, setCart] = useState<POSCartItem[]>([]);
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('especes');
  const [amountPaid, setAmountPaid] = useState('');
  const [session, setSession] = useState<POSSession | null>(null);
  const [tickets, setTickets] = useState<POSTicket[]>([]);
  const [tab, setTab] = useState('caisse');
  const [sessionDialog, setSessionDialog] = useState(false);
  const [sessionBalance, setSessionBalance] = useState('0');
  const [closingBalance, setClosingBalance] = useState('');
  const [notes, setNotes] = useState('');

  const load = () => {
    setProducts(getPOSProducts());
    setTickets(getTickets());
    setSession(getActiveSession());
  };
  useEffect(() => { load(); window.addEventListener('forsa-db-changed', load); return () => window.removeEventListener('forsa-db-changed', load); }, []);

  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    return products.filter(p => p.active && (!s || p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s) || p.barcode?.includes(s)));
  }, [products, search]);

  const cartTotal = useMemo(() => cart.reduce((s, i) => s + (i.unitPrice - i.discount) * i.quantity * (1 + i.tvaRate), 0), [cart]);
  const cartTotalHT = useMemo(() => cart.reduce((s, i) => s + (i.unitPrice - i.discount) * i.quantity, 0), [cart]);

  const addToCart = (p: POSProduct) => {
    setCart(c => {
      const existing = c.find(i => i.productId === p.id);
      if (existing) return c.map(i => i.productId === p.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...c, { productId: p.id, sku: p.sku, label: p.name, unitPrice: p.price, tvaRate: p.tvaRate, quantity: 1, discount: 0 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart(c => c.map(i => i.productId === id ? { ...i, quantity: Math.max(0, i.quantity + delta) } : i).filter(i => i.quantity > 0));
  };

  const removeFromCart = (id: string) => setCart(c => c.filter(i => i.productId !== id));

  const updateDiscount = (id: string, discount: number) => {
    setCart(c => c.map(i => i.productId === id ? { ...i, discount: Math.max(0, Math.min(discount, i.unitPrice)) } : i));
  };

  const checkout = () => {
    if (!session) { toast({ variant: 'destructive', title: 'Aucune session ouverte', description: 'Ouvrez une session avant d\'encaisser' }); return; }
    if (cart.length === 0) { toast({ variant: 'destructive', title: 'Panier vide' }); return; }
    const paid = parseFloat(amountPaid) || cartTotal;
    if (paid < cartTotal) { toast({ variant: 'destructive', title: 'Montant insuffisant' }); return; }
    try {
      const ticket = createTicket(cart, paymentMethod, paid, session.cashierName, notes || undefined);
      toast({ title: 'Vente enregistrée', description: `${ticket.id} — ${fm(ticket.totalTTC)}` });
      setCart([]); setAmountPaid(''); setNotes(''); load();
    } catch { toast({ variant: 'destructive', title: 'Erreur d\'encaissement' }); }
  };

  const startSession = () => {
    try {
      const s = openSession('Caissier', parseFloat(sessionBalance) || 0);
      setSession(s); setSessionDialog(false); toast({ title: 'Session ouverte' });
    } catch (e: any) { toast({ variant: 'destructive', title: e.message }); }
  };

  const endSession = () => {
    if (!session) return;
    try {
      closeSession(session.id, parseFloat(closingBalance) || 0);
      setSession(null); setClosingBalance(''); toast({ title: 'Session clôturée' });
      load();
    } catch { toast({ variant: 'destructive', title: 'Erreur clôture' }); }
  };

  const today = getTodaySales();
  const todaySummary = getDailySummary();
  const weekReport = getWeeklyReport();

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Point de Vente</h1>
          <p className="text-[11px] text-muted-foreground mt-0.5">Caisse enregistreuse — TVA Algérie</p>
        </div>
        <div className="flex items-center gap-2">
          {session ? (
            <Dialog open={!!closingBalance || undefined} onOpenChange={o => !o && setClosingBalance('')}>
              <DialogTrigger asChild><Button variant="outline" size="sm" className="h-7 text-[11px] px-2.5"><LogOut className="mr-1 h-3 w-3" />Clôturer</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Clôturer la session</DialogTitle></DialogHeader>
                <div className="space-y-3 py-2">
                  <div className="flex justify-between text-sm"><span>Total ventes</span><span className="font-semibold">{fm(session.totalSales)}</span></div>
                  <div className="flex justify-between text-sm"><span>Tickets</span><span className="font-semibold">{session.ticketCount}</span></div>
                  <div className="space-y-1.5">
                    <Label>Solde de caisse ({fm(session.openingBalance + session.totalSales)} attendu)</Label>
                    <Input type="number" value={closingBalance} onChange={e => setClosingBalance(e.target.value)} placeholder="Montant réel en caisse" />
                  </div>
                  <Button onClick={endSession} className="w-full" disabled={!closingBalance}>Clôturer</Button>
                </div>
              </DialogContent>
            </Dialog>
          ) : (
            <Dialog open={sessionDialog} onOpenChange={setSessionDialog}>
              <DialogTrigger asChild><Button size="sm" className="h-7 text-[11px] px-2.5"><Wallet className="mr-1 h-3 w-3" />Ouvrir session</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Nouvelle session</DialogTitle></DialogHeader>
                <div className="space-y-3 py-2">
                  <div className="space-y-1.5">
                    <Label>Fond de caisse</Label>
                    <Input type="number" value={sessionBalance} onChange={e => setSessionBalance(e.target.value)} placeholder="0" />
                  </div>
                  <Button onClick={startSession} className="w-full">Ouvrir</Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-3 max-w-[400px]">
          <TabsTrigger value="caisse" className="text-xs"><ShoppingCart className="mr-1.5 h-3.5 w-3.5" />Caisse</TabsTrigger>
          <TabsTrigger value="historique" className="text-xs"><History className="mr-1.5 h-3.5 w-3.5" />Historique</TabsTrigger>
          <TabsTrigger value="rapports" className="text-xs"><BarChart3 className="mr-1.5 h-3.5 w-3.5" />Rapports</TabsTrigger>
        </TabsList>

        {/* CAISSE */}
        <TabsContent value="caisse" className="mt-4">
          {!session ? (
            <Card><CardContent className="p-12 text-center"><div className="flex flex-col items-center gap-3"><Wallet className="h-12 w-12 text-muted-foreground/20" /><p className="text-sm text-muted-foreground">Ouvrez une session pour commencer à vendre</p></div></CardContent></Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {/* Products */}
              <Card className="lg:col-span-2 xl:col-span-3">
                <CardHeader className="pb-2 px-4 pt-3">
                  <div className="flex items-center gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/40" />
                      <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher produit (nom, SKU, code-barres)..." className="pl-8 h-8 text-xs" />
                    </div>
                    <Badge variant="outline" className="text-[10px] h-5">{products.filter(p => p.active).length} produits</Badge>
                  </div>
                </CardHeader>
                <CardContent className="px-3 pb-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5 max-h-[420px] overflow-y-auto pr-1">
                    {filtered.map(p => (
                      <button key={p.id} onClick={() => addToCart(p)} disabled={p.stock <= 0}
                        className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-left transition-all hover:border-primary/40 hover:bg-primary/5 ${p.stock <= 0 ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}>
                        <div className="w-full aspect-square rounded-md bg-muted/30 flex items-center justify-center text-xl font-bold text-muted-foreground/30">{p.name[0]}</div>
                        <span className="text-[11px] font-medium leading-tight text-center line-clamp-2">{p.name}</span>
                        <span className="text-[11px] font-bold text-primary">{fm(p.price)}</span>
                        <span className="text-[9px] text-muted-foreground">{p.stock} en stock</span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Cart */}
              <Card>
                <CardHeader className="pb-2 px-4 pt-3 flex-row items-center justify-between">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wider">Panier</CardTitle>
                  <Badge variant="secondary" className="text-[10px] h-5">{cart.length}</Badge>
                </CardHeader>
                <CardContent className="px-3 pb-3 space-y-2">
                  {cart.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground text-center py-6">Panier vide</p>
                  ) : (
                    <div className="space-y-1 max-h-[280px] overflow-y-auto pr-1">
                      {cart.map((item, i) => (
                        <div key={item.productId + i} className="flex items-center gap-1.5 p-1.5 rounded-md bg-muted/20">
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-medium truncate">{item.label}</p>
                            <p className="text-[9px] text-muted-foreground">{fm(item.unitPrice)} × {item.quantity}</p>
                          </div>
                          <div className="flex items-center gap-0.5">
                            <button onClick={() => updateQty(item.productId, -1)} className="h-5 w-5 rounded flex items-center justify-center hover:bg-muted text-[10px]"><Minus className="h-2.5 w-2.5" /></button>
                            <span className="w-5 text-center text-[10px] font-medium">{item.quantity}</span>
                            <button onClick={() => updateQty(item.productId, 1)} className="h-5 w-5 rounded flex items-center justify-center hover:bg-muted text-[10px]"><Plus className="h-2.5 w-2.5" /></button>
                          </div>
                          <span className="text-[11px] font-semibold w-16 text-right">{fm((item.unitPrice - item.discount) * item.quantity * (1 + item.tvaRate))}</span>
                          <button onClick={() => removeFromCart(item.productId)} className="h-5 w-5 rounded flex items-center justify-center hover:bg-destructive/10 text-destructive/50 hover:text-destructive"><X className="h-2.5 w-2.5" /></button>
                        </div>
                      ))}
                    </div>
                  )}

                  {cart.length > 0 && (
                    <>
                      <div className="border-t pt-2 space-y-1">
                        <div className="flex justify-between text-[10px] text-muted-foreground"><span>HT</span><span>{fm(cartTotalHT)}</span></div>
                        <div className="flex justify-between text-[10px] text-muted-foreground"><span>TVA</span><span>{fm(cartTotal - cartTotalHT)}</span></div>
                        <div className="flex justify-between text-sm font-bold"><span>TTC</span><span>{fm(cartTotal)}</span></div>
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <Select value={paymentMethod} onValueChange={v => setPaymentMethod(v as PaymentMethod)}>
                          <SelectTrigger className="h-7 text-[11px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(PAYMENT_LABELS).map(([k, v]) => (
                              <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input type="number" value={amountPaid} onChange={e => setAmountPaid(e.target.value)} placeholder="Montant reçu" className="h-7 text-xs" />
                        {parseFloat(amountPaid) > cartTotal && <p className="text-[10px] text-emerald-600 font-medium">Rendu : {fm(parseFloat(amountPaid) - cartTotal)}</p>}
                        <Button onClick={checkout} className="w-full h-8 text-xs gap-1.5">
                          <ShoppingCart className="h-3.5 w-3.5" /> Encaisser {fm(cartTotal)}
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* HISTORIQUE */}
        <TabsContent value="historique" className="mt-4">
          <Card>
            <CardHeader className="pb-2 px-4 pt-3 flex-row items-center justify-between">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider">Tickets de caisse</CardTitle>
              <Button variant="outline" size="sm" onClick={() => exportToExcelSimple(tickets, 'tickets')} className="h-7 text-[11px] px-2.5"><Printer className="mr-1 h-3 w-3" />Export</Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {tickets.slice(0, 50).map(t => (
                  <div key={t.id} className="flex items-center justify-between px-4 py-2 hover:bg-muted/20">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-md bg-primary/8 flex items-center justify-center">
                        {(() => { const Icon = PAYMENT_ICONS[t.paymentMethod]; return <Icon className="h-3.5 w-3.5 text-primary" />; })()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{t.id}</p>
                        <p className="text-[10px] text-muted-foreground">{t.items.length} articles · {t.cashierName} · {new Date(t.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold">{fm(t.totalTTC)}</p>
                      <Badge variant="outline" className="text-[9px] h-4 px-1">{PAYMENT_LABELS[t.paymentMethod]}</Badge>
                    </div>
                  </div>
                ))}
                {tickets.length === 0 && <p className="text-xs text-muted-foreground text-center py-8">Aucun ticket</p>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* RAPPORTS */}
        <TabsContent value="rapports" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="col-span-2 grid gap-4 grid-cols-3">
              <div className="kpi-card"><div className="flex items-start justify-between mb-1"><span className="text-[10px] font-semibold text-muted-foreground uppercase">Aujourd'hui</span><TrendingUp className="h-4 w-4 text-primary" /></div><div className="text-lg font-bold">{fm(today.total)}</div><p className="text-[10px] text-muted-foreground">{today.count} tickets</p></div>
              <div className="kpi-card"><div className="flex items-start justify-between mb-1"><span className="text-[10px] font-semibold text-muted-foreground uppercase">Ticket moyen</span><Receipt className="h-4 w-4 text-emerald-600" /></div><div className="text-lg font-bold">{fm(todaySummary.avgTicket)}</div></div>
              <div className="kpi-card"><div className="flex items-start justify-between mb-1"><span className="text-[10px] font-semibold text-muted-foreground uppercase">Espèces</span><Banknote className="h-4 w-4 text-amber-600" /></div><div className="text-lg font-bold">{fm(today.byPayment.especes || 0)}</div></div>
            </div>
            <Card>
              <CardHeader className="pb-1 px-4 pt-3"><CardTitle className="text-xs font-semibold uppercase tracking-wider">Moyens de paiement</CardTitle></CardHeader>
              <CardContent className="px-4 pb-3 space-y-1.5">
                {Object.entries(PAYMENT_LABELS).map(([k, v]) => (
                  <div key={k} className="flex justify-between text-[11px]"><span className="text-muted-foreground">{v}</span><span className="font-semibold">{fm(today.byPayment[k] || 0)}</span></div>
                ))}
              </CardContent>
            </Card>
          </div>
          <Card className="mt-4">
            <CardHeader className="pb-1 px-4 pt-3"><CardTitle className="text-xs font-semibold uppercase tracking-wider">Semaine</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="grid grid-cols-7 gap-2">
                {weekReport.map(d => (
                  <div key={d.day} className="text-center p-2 rounded-lg bg-muted/20">
                    <p className="text-[10px] text-muted-foreground">{d.day}</p>
                    <p className="text-xs font-bold">{fm(d.total)}</p>
                    <p className="text-[9px] text-muted-foreground">{d.count} tickets</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
