'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Loader2, Upload, Building2, FileText, Settings2 } from 'lucide-react';
import { localDatabase } from '@/lib/database';
import { Separator } from '@/components/ui/separator';
import {
  type FormeJuridique, type EntrepriseComplete, loadEntrepriseConfig,
  saveEntrepriseConfig, getConfigFiscaleForFormeJuridique
} from '@/lib/entreprise-config';

const FORMES: FormeJuridique[] = ['SARL', 'SPA', 'EURL', 'SNC', 'Entreprise Individuelle', 'Auto-entrepreneur'];

const WILAYAS = [
  'Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra', 'Béchar',
  'Blida', 'Bouira', 'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret', 'Tizi Ouzou', 'Alger',
  'Djelfa', 'Jijel', 'Sétif', 'Saïda', 'Skikda', 'Sidi Bel Abbès', 'Annaba', 'Guelma',
  'Constantine', 'Médéa', 'Mostaganem', "M'Sila", 'Mascara', 'Ouargla', 'Oran',
  'El Bayadh', 'Illizi', 'Bordj Bou Arreridj', 'Boumerdès', 'El Tarf', 'Tindouf',
  'Tissemsilt', 'El Oued', 'Khenchela', 'Souk Ahras', 'Tipaza', 'Mila', 'Aïn Defla',
  'Naâma', 'Aïn Témouchent', 'Ghardaïa', 'Relizane',
];

export function CompanyProfile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { language } = useLanguage();
  const t = (fr: string, ar: string) => language === 'ar' ? ar : fr;

  const [config, setConfig] = useState<EntrepriseComplete | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<string>('');

  useEffect(() => {
    const loaded = loadEntrepriseConfig();
    if (loaded) {
      setConfig(loaded);
      setLogoFile(loaded.infosLegales.logoBase64 || '');
    }
    setLoading(false);
  }, []);

  const updateInfos = (field: string, value: any) => {
    if (!config) return;
    setConfig({
      ...config,
      infosLegales: { ...config.infosLegales, [field]: value },
    });
  };

  const handleFormeChange = (forme: FormeJuridique) => {
    if (!config) return;
    updateInfos('formeJuridique', forme);
    setConfig(prev => prev ? {
      ...prev,
      configFiscale: getConfigFiscaleForFormeJuridique(forme, prev.infosLegales.activitePrincipale),
    } : prev);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const b64 = ev.target?.result as string;
      setLogoFile(b64);
      updateInfos('logoBase64', b64);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    try {
      saveEntrepriseConfig(config);
      toast({ title: t('Entreprise mise à jour', 'تم تحديث الشركة'), description: t('Toutes les informations ont été sauvegardées.', 'تم حفظ جميع المعلومات.') });
    } catch {
      toast({ title: t('Erreur lors de la sauvegarde', 'خطأ في الحفظ'), variant: 'destructive' });
    }
    setSaving(false);
  };

  if (loading) return <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!config) return <p className="text-muted-foreground text-center p-8">Aucune configuration trouvée. Lancez la configuration initiale.</p>;

  const f = config.configFiscale;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            {t('Informations légales', 'المعلومات القانونية')}
          </CardTitle>
          <CardDescription>{t('Raison sociale, forme juridique, NIF, RC...', 'الاسم القانوني، الشكل القانوني، رقم التعريف الضريبي...')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('Raison Sociale', 'الاسم القانوني')}</Label>
              <Input value={config.infosLegales.raisonSociale} onChange={e => updateInfos('raisonSociale', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t('Forme juridique', 'الشكل القانوني')}</Label>
              <Select value={config.infosLegales.formeJuridique} onValueChange={(v: FormeJuridique) => handleFormeChange(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FORMES.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>NIF</Label>
              <Input value={config.infosLegales.nif} onChange={e => updateInfos('nif', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>NIS</Label>
              <Input value={config.infosLegales.nis} onChange={e => updateInfos('nis', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>RC</Label>
              <Input value={config.infosLegales.rc} onChange={e => updateInfos('rc', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t('Numéro Article', 'رقم المادة')}</Label>
              <Input value={config.infosLegales.numeroArticle} onChange={e => updateInfos('numeroArticle', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t('Activité principale', 'النشاط الرئيسي')}</Label>
              <Input value={config.infosLegales.activitePrincipale} onChange={e => updateInfos('activitePrincipale', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t('Capital social (DZD)', 'رأس المال (د.ج)')}</Label>
              <Input type="number" value={config.infosLegales.capitalSocial} onChange={e => updateInfos('capitalSocial', Number(e.target.value))} />
            </div>
            <div className="space-y-2">
              <Label>{t('Gérant', 'المدير')}</Label>
              <Input value={config.infosLegales.gerant} onChange={e => updateInfos('gerant', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t('Date de création', 'تاريخ التأسيس')}</Label>
              <Input type="date" value={config.infosLegales.dateCreation} onChange={e => updateInfos('dateCreation', e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            {t('Coordonnées', 'الإحداثيات')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('Wilaya', 'الولاية')}</Label>
              <Select value={config.infosLegales.wilaya} onValueChange={v => updateInfos('wilaya', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-60">
                  {WILAYAS.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t('Commune', 'البلدية')}</Label>
              <Input value={config.infosLegales.commune} onChange={e => updateInfos('commune', e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t('Adresse complète', 'العنوان الكامل')}</Label>
            <Textarea value={config.infosLegales.adresseComplete} onChange={e => updateInfos('adresseComplete', e.target.value)} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('Téléphone', 'الهاتف')}</Label>
              <Input value={config.infosLegales.telephone} onChange={e => updateInfos('telephone', e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" value={config.infosLegales.email} onChange={e => updateInfos('email', e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t('Logo', 'الشعار')}</Label>
            <div className="flex items-center gap-4">
              <Button variant="outline" type="button" className="relative" onClick={() => document.getElementById('logo-edit')?.click()}>
                <Upload className="h-4 w-4 mr-2" />
                {logoFile ? t('Changer le logo', 'تغيير الشعار') : t('Uploader un logo', 'رفع شعار')}
              </Button>
              <input id="logo-edit" type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
              {logoFile && <img src={logoFile} alt="Logo" className="h-14 w-14 object-contain rounded border" />}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-primary" />
            {t('Configuration fiscale', 'التكوين الضريبي')}
          </CardTitle>
          <CardDescription>
            {t('Configuration automatique selon la forme juridique', 'تكوين تلقائي حسب الشكل القانوني')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
            <div className="p-3 rounded-lg bg-muted/30">
              <span className="text-muted-foreground text-xs">{t('Régime', 'النظام')}</span>
              <p className="font-medium mt-1">{f.regime}</p>
            </div>
            {f.ibs && (
              <div className="p-3 rounded-lg bg-muted/30">
                <span className="text-muted-foreground text-xs">IBS</span>
                <p className="font-medium mt-1">{(f.ibs.taux * 100).toFixed(0)}% ({f.ibs.type})</p>
              </div>
            )}
            <div className="p-3 rounded-lg bg-muted/30">
              <span className="text-muted-foreground text-xs">TVA</span>
              <p className="font-medium mt-1">{(f.tva.taux * 100).toFixed(0)}%</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/30">
              <span className="text-muted-foreground text-xs">TAP</span>
              <p className="font-medium mt-1">{(f.tap.taux * 100).toFixed(0)}%</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/30">
              <span className="text-muted-foreground text-xs">G50</span>
              <p className="font-medium mt-1">{f.g50.obligatoire ? 'Obligatoire' : 'Non requis'}</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/30">
              <span className="text-muted-foreground text-xs">{t('Bilan', 'الميزانية')}</span>
              <p className="font-medium mt-1">{f.bilan.type}</p>
            </div>
          </div>
          <Separator className="my-3" />
          <div className="text-sm">
            <span className="text-muted-foreground">{t('Déclarations :', 'التصريحات:')}</span>
            <ul className="list-disc list-inside mt-1">
              {f.declarations.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          </div>
        </CardContent>
      </Card>

      <CardFooter className="px-0 flex justify-end">
        <Button onClick={handleSave} disabled={saving} size="lg">
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('Enregistrer les modifications', 'حفظ التغييرات')}
        </Button>
      </CardFooter>
    </div>
  );
}
