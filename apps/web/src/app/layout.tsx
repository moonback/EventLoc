import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Header } from '@/components/Header';
import { AuthProvider } from '@/lib/auth';
import './globals.css';

export const metadata: Metadata = {
  title: 'EventLoc — Location de matériel événementiel',
  description: 'Trouvez et réservez photobooths, jeux, mobilier et matériel audiovisuel auprès de loueurs partout en France.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <AuthProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
            © {new Date().getFullYear()} EventLoc — la marketplace de la location événementielle ·{' '}
            <Link href="/inscription?role=RENTER" className="text-brand-700 hover:underline">
              Devenir loueur
            </Link>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
