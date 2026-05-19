import type { Metadata, Viewport } from 'next';
import './globals.css';
import BottomNav from './components/BottomNav';

export const metadata: Metadata = {
  title: 'Food Tracker',
  description: 'Personal calorie, protein, weight, and measurements tracker',
  appleWebApp: {
    capable: true,
    title: 'Food Tracker',
    statusBarStyle: 'default',
  },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-zinc-50 text-zinc-900 antialiased">
        <main className="mx-auto max-w-2xl pb-24">{children}</main>
        <BottomNav />
      </body>
    </html>
  );
}
