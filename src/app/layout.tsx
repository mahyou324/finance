import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { Inter, Space_Grotesk, Cairo } from 'next/font/google';
import { cn } from '@/lib/utils';
import { AuthProvider } from '@/components/providers/auth-provider';
import { LanguageProvider } from '@/lib/i18n/LanguageContext';
import { ElectronProvider } from '@/components/electron/electron-provider';
import { ElectronBadge } from '@/components/electron/electron-badge';
import { ServiceWorkerRegister } from '@/components/pwa/service-worker-register';
import { InstallPrompt } from '@/components/pwa/install-prompt';

const fontSans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

const fontMono = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-mono',
});

const fontArabic = Cairo({
  subsets: ['arabic'],
  variable: '--font-arabic',
});

export const metadata: Metadata = {
  title: { default: 'Forsa Finance', template: '%s — Forsa Finance' },
  description: 'ERP de finance et comptabilité tout-en-un pour les entreprises algériennes — 100% hors ligne.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon-192.svg',
    apple: '/icon-512.svg',
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' ws: wss: http://localhost:9003; font-src 'self' data:; frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'",
  },
  appleWebApp: {
    capable: true,
    title: 'Forsa Finance',
    statusBarStyle: 'black-translucent',
  },
  applicationName: 'Forsa Finance',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0f' },
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="dark" suppressHydrationWarning>
      <body className={cn('font-sans antialiased min-h-screen bg-background bg-gradient-to-br from-background via-background/95 to-secondary/30 selection:bg-primary/30 transition-colors duration-300', fontSans.variable, fontMono.variable, fontArabic.variable)}>

        <AuthProvider>
          <LanguageProvider>
            <ElectronProvider>
              <div className="relative flex min-h-screen flex-col">
                {children}
              </div>
            </ElectronProvider>
          </LanguageProvider>
        </AuthProvider>
        <Toaster />
        <ServiceWorkerRegister />
        <InstallPrompt />
        <ElectronBadge />
      </body>
    </html>
  );
}
