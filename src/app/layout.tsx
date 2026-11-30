import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { SessionProvider } from 'next-auth/react';
import { initDb } from '@/lib/db';

initDb().catch(console.error);

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Monitoring Pengantaran',
  description: 'Sistem monitoring surat jalan dan pengantaran',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className={inter.className}>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
