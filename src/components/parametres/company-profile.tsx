'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Loader2 } from 'lucide-react';
import { localDatabase } from '@/lib/database';

export function CompanyProfile() {
  const { company, user } = useAuth();
  const { toast } = useToast();
  const { language } = useLanguage();
  const t = (fr: string, ar: string) => language === 'ar' ? ar : fr;

  const [name, setName] = useState('');
  const [nif, setNif] = useState('');
  const [nis, setNis] = useState('');
  const [rc, setRc] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (company) {
      setName(company.name || '');
      setNif(company.nif || '');
      setRc(company.rc || '');
      setAddress(company.address || '');
      setPhone(company.phone || '');
      setEmail(company.email || '');
    }
  }, [company]);

  const handleSave = async () => {
    if (!company || !user) return;
    setSaving(true);
    try {
      localDatabase.update('companies', company.id, {
        name,
        nif,
        rc,
        address,
        phone,
        email,
      });
      toast({ title: t('Entreprise mise à jour', 'تم تحديث الشركة') });
    } catch {
      toast({ title: t('Erreur lors de la sauvegarde', 'خطأ في الحفظ'), variant: 'destructive' });
    }
    setSaving(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Profil de l\'entreprise', 'ملف الشركة')}</CardTitle>
        <CardDescription>{t('Mettez à jour les informations de votre entreprise.', 'قم بتحديث معلومات شركتك')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="companyName">{t('Raison Sociale', 'الاسم القانوني')}</Label>
            <Input id="companyName" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nif">NIF</Label>
            <Input id="nif" value={nif} onChange={e => setNif(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="nis">NIS</Label>
            <Input id="nis" value={nis} onChange={e => setNis(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rc">RC</Label>
            <Input id="rc" value={rc} onChange={e => setRc(e.target.value)} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="address">{t('Adresse', 'العنوان')}</Label>
          <Textarea id="address" value={address} onChange={e => setAddress(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="phone">{t('Téléphone', 'الهاتف')}</Label>
            <Input id="phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <Button onClick={handleSave} disabled={saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('Enregistrer les modifications', 'حفظ التغييرات')}
        </Button>
      </CardFooter>
    </Card>
  );
}
