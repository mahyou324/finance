'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/components/providers/auth-provider';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Loader2, LockKeyhole, Mail, Shield } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

const loginSchema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(6, 'Minimum 6 caractères'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { signIn } = useAuth();
  const { t, language } = useLanguage();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [requires2fa, setRequires2fa] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    setError(null);
    try {
      const result = await signIn(data.email, data.password);
      if (result.error) {
        setError(result.error);
      } else if (result.requires2fa && result.userId) {
        setRequires2fa(true);
        setUserId(result.userId);
      } else {
        router.push('/dashboard');
        router.refresh();
      }
    } catch {
      setError('Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  const handle2FAVerify = async () => {
    if (!userId || !twoFactorCode) return;
    setTwoFactorLoading(true);
    setError(null);
    try {
      const res = await apiClient.validate2FA(userId, twoFactorCode);
      if (res.success) {
        // 2FA valid — login again to get JWT
        const email = (document.querySelector('input[name="email"]') as HTMLInputElement)?.value;
        const password = (document.querySelector('input[name="password"]') as HTMLInputElement)?.value;
        if (email && password) {
          const result = await signIn(email, password);
          if (result.error) { setError(result.error); return; }
        }
        router.push('/dashboard');
        router.refresh();
      } else {
        setError(res.error || 'Code 2FA invalide');
      }
    } catch {
      setError('Erreur de vérification 2FA');
    } finally {
      setTwoFactorLoading(false);
    }
  };

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  if (requires2fa) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4" dir={dir}>
        <Card className="w-full max-w-md border-primary/10 shadow-2xl backdrop-blur-sm bg-card/80">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <CardTitle className="text-xl font-headline">{language === 'ar' ? 'التحقق بخطوتين' : 'Vérification à deux facteurs'}</CardTitle>
            <CardDescription>{language === 'ar' ? 'أدخل الرمز من تطبيق المصادقة الخاص بك' : 'Saisissez le code depuis votre application d\'authentification'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && <Alert variant="destructive" className="py-2 text-xs"><AlertDescription>{error}</AlertDescription></Alert>}
            <div className="space-y-2">
              <Label>{language === 'ar' ? 'رمز التحقق' : 'Code de vérification'}</Label>
              <Input
                placeholder="000000"
                value={twoFactorCode}
                onChange={e => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="text-center text-2xl tracking-[0.5em] font-mono h-12"
                maxLength={6}
                autoFocus
              />
            </div>
            <Button className="w-full" onClick={handle2FAVerify} disabled={twoFactorLoading || twoFactorCode.length < 6}>
              {twoFactorLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Shield className="h-4 w-4 mr-2" />}
              {language === 'ar' ? 'تحقق' : 'Vérifier'}
            </Button>
            <Button variant="ghost" className="w-full text-xs" onClick={() => { setRequires2fa(false); setError(null); }}>
              {language === 'ar' ? 'عودة' : 'Retour'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4" dir={dir}>
      <Card className="w-full max-w-md border-primary/10 shadow-2xl backdrop-blur-sm bg-card/80">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <LockKeyhole className="w-6 h-6 text-primary" />
          </div>
          <h1 className="sr-only text-xl font-semibold leading-none tracking-tight font-headline">Connexion</h1>
          <CardTitle className="text-xl font-headline">Connexion</CardTitle>
          <CardDescription>{language === 'ar' ? 'أدخل بيانات دخولك' : 'Entrez vos identifiants pour continuer'}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {error && <Alert variant="destructive" className="py-2 text-xs"><AlertDescription>{error}</AlertDescription></Alert>}
            <div className="space-y-2">
              <Label htmlFor="email">{language === 'ar' ? 'البريد الإلكتروني' : 'Adresse Email'}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input id="email" type="email" {...register('email')} className="pl-9" placeholder="email@exemple.com" autoFocus />
              </div>
              {errors.email && <p className="text-xs text-red-500">{errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{language === 'ar' ? 'كلمة المرور' : 'Mot de passe'}</Label>
              <div className="relative">
                <LockKeyhole className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input id="password" type="password" {...register('password')} className="pl-9" placeholder="••••••••" />
              </div>
              {errors.password && <p className="text-xs text-red-500">{errors.password.message}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              {language === 'ar' ? 'دخول' : 'Se connecter'}
            </Button>
            <div className="flex justify-between text-xs text-muted-foreground">
              <Link href="/auth/forgot-password" className="hover:text-primary transition-colors">{language === 'ar' ? 'نسيت كلمة المرور؟' : 'Mot de passe oublié ?'}</Link>
              <Link href="/auth/register" className="hover:text-primary transition-colors">{language === 'ar' ? 'إنشاء حساب' : 'Créer un compte'}</Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
