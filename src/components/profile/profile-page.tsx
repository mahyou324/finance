'use client';

import { useState, useEffect } from 'react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Mail, Shield, Key, Save, Loader2 } from "lucide-react";
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/hooks/use-toast';
import { hashPassword } from '@/lib/auth';

export default function ProfilePage() {
  const { t, language } = useLanguage();
  const { user, signOut } = useAuth();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setEmail(user.email || '');
    }
  }, [user]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const raw = localStorage.getItem('forsa_finance_users');
      const users: any[] = raw ? JSON.parse(raw) : [];
      const idx = users.findIndex((u: any) => u.id === user?.id);
      if (idx === -1) throw new Error('User not found');

      users[idx].first_name = firstName;
      users[idx].last_name = lastName;
      users[idx].email = email;
      users[idx].updated_at = new Date().toISOString();

      localStorage.setItem('forsa_finance_users', JSON.stringify(users));
      toast({ title: language === 'ar' ? 'تم الحفظ' : 'Profil mis à jour' });
    } catch {
      toast({ title: language === 'ar' ? 'خطأ في الحفظ' : 'Erreur lors de la sauvegarde', variant: 'destructive' });
    }
    setSaving(false);
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast({ title: language === 'ar' ? 'كلمات المرور غير متطابقة' : 'Les mots de passe ne correspondent pas', variant: 'destructive' });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: language === 'ar' ? 'كلمة المرور قصيرة جداً' : 'Mot de passe trop court (min 6 caractères)', variant: 'destructive' });
      return;
    }
    setChangingPassword(true);
    try {
      const raw = localStorage.getItem('forsa_finance_users');
      const users: any[] = raw ? JSON.parse(raw) : [];
      const idx = users.findIndex((u: any) => u.id === user?.id);
      if (idx === -1) throw new Error('User not found');

      const hashed = await hashPassword(newPassword);
      users[idx].password = hashed;
      users[idx].updated_at = new Date().toISOString();
      localStorage.setItem('forsa_finance_users', JSON.stringify(users));

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      toast({ title: language === 'ar' ? 'تم تغيير كلمة المرور' : 'Mot de passe modifié avec succès' });
    } catch {
      toast({ title: language === 'ar' ? 'خطأ' : 'Erreur lors du changement', variant: 'destructive' });
    }
    setChangingPassword(false);
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const initials = `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() || 'U';

  return (
    <div className="flex flex-col gap-8 max-w-4xl mx-auto w-full">
      <div>
        <h1 className="text-3xl font-bold font-headline tracking-tight">{t('profile')}</h1>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        <Card className="md:col-span-1 border-border/40 shadow-sm bg-card/50 backdrop-blur-sm">
          <CardHeader className="text-center pb-4">
            <Avatar className="w-24 h-24 mx-auto mb-4 border-4 border-background shadow-lg">
              <AvatarImage src={`https://ui-avatars.com/api/?name=${firstName}+${lastName}&background=6366f1&color=fff`} />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <CardTitle>{firstName} {lastName}</CardTitle>
            <CardDescription className="flex items-center justify-center mt-2 gap-1">
              <Shield className="w-3 h-3 text-primary" />
              {user.role === 'admin' ? (language === 'ar' ? 'مدير النظام' : 'Administrateur') : (language === 'ar' ? 'مستخدم' : 'Utilisateur')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{language === 'ar' ? 'الحالة' : 'Statut'}</span>
              <span className="text-green-500 font-medium">{language === 'ar' ? 'نشط' : 'Actif'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{language === 'ar' ? 'آخر اتصال' : 'Dernière connexion'}</span>
              <span className="font-medium">{user.last_login ? new Date(user.last_login).toLocaleDateString() : '-'}</span>
            </div>
            <Button className="w-full" variant="outline" onClick={signOut}>
              {language === 'ar' ? 'تسجيل الخروج' : 'Déconnexion'}
            </Button>
          </CardContent>
        </Card>

        <Card className="md:col-span-2 border-border/40 shadow-sm bg-card/50 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>{language === 'ar' ? 'معلومات شخصية' : 'Informations Personnelles'}</CardTitle>
            <CardDescription>
              {language === 'ar' ? 'قم بتحديث معلومات حسابك' : 'Mettez à jour vos informations de compte.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="first-name">{language === 'ar' ? 'الاسم الأول' : 'Prénom'}</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="first-name" value={firstName} onChange={e => setFirstName(e.target.value)} className="pl-9" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="last-name">{language === 'ar' ? 'اسم العائلة' : 'Nom'}</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="last-name" value={lastName} onChange={e => setLastName(e.target.value)} className="pl-9" />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">{language === 'ar' ? 'البريد الإلكتروني' : 'Adresse Email'}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} className="pl-9" />
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <Button onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                {language === 'ar' ? 'حفظ التغييرات' : 'Enregistrer les modifications'}
              </Button>
            </div>

            <div className="space-y-2 pt-4 border-t">
              <h3 className="text-lg font-medium">{language === 'ar' ? 'الأمان' : 'Sécurité'}</h3>
              {!showPassword ? (
                <div className="p-4 border rounded-lg bg-background/50 flex justify-between items-center">
                  <div>
                    <p className="font-medium">{language === 'ar' ? 'كلمة المرور' : 'Mot de passe'}</p>
                    <p className="text-sm text-muted-foreground">{language === 'ar' ? 'آخر تعديل قبل 30 يوماً' : 'Dernière modification il y a 30 jours'}</p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setShowPassword(true)}>
                    <Key className="mr-2 h-4 w-4" />
                    {language === 'ar' ? 'تغيير' : 'Changer'}
                  </Button>
                </div>
              ) : (
                <div className="p-4 border rounded-lg bg-background/50 space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="new-password">{language === 'ar' ? 'كلمة المرور الجديدة' : 'Nouveau mot de passe'}</Label>
                    <Input id="new-password" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">{language === 'ar' ? 'تأكيد كلمة المرور' : 'Confirmer le mot de passe'}</Label>
                    <Input id="confirm-password" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button variant="ghost" size="sm" onClick={() => { setShowPassword(false); setNewPassword(''); setConfirmPassword(''); }}>
                      {language === 'ar' ? 'إلغاء' : 'Annuler'}
                    </Button>
                    <Button size="sm" onClick={handleChangePassword} disabled={changingPassword || !newPassword || !confirmPassword}>
                      {changingPassword ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Key className="h-4 w-4 mr-2" />}
                      {language === 'ar' ? 'تأكيد' : 'Confirmer'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
