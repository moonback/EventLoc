'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

export function Header() {
  const { user, setToken } = useAuth();
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
        <Link href="/" className="text-xl font-bold text-brand-700">
          Event<span className="text-accent">Loc</span>
        </Link>
        <Link href="/catalogue" className="text-sm text-slate-700 hover:text-brand-700">
          Catalogue
        </Link>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {user ? (
            <>
              <Link href="/messages" className="text-slate-700 hover:text-brand-700">
                Messages
              </Link>
              <Link href="/compte" className="text-slate-700 hover:text-brand-700">
                Mes locations
              </Link>
              {user.role === 'RENTER' && (
                <Link href="/loueur" className="text-slate-700 hover:text-brand-700">
                  Espace loueur
                </Link>
              )}
              {user.role === 'ADMIN' && (
                <Link href="/admin" className="text-slate-700 hover:text-brand-700">
                  Administration
                </Link>
              )}
              <span className="hidden text-slate-400 sm:inline">|</span>
              <span className="hidden text-slate-600 sm:inline">{user.name}</span>
              <button
                className="btn-outline py-1.5"
                onClick={() => {
                  setToken(null);
                  router.push('/');
                }}
              >
                Déconnexion
              </button>
            </>
          ) : user === null ? (
            <>
              <Link href="/connexion" className="text-slate-700 hover:text-brand-700">
                Connexion
              </Link>
              <Link href="/inscription" className="btn-primary py-1.5">
                Inscription
              </Link>
            </>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
