'use client';
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';

export type Role = 'CLIENT' | 'RENTER' | 'ADMIN';
export interface Me {
  id: string;
  email: string;
  name: string;
  role: Role;
  shop: { id: string; name: string } | null;
}

// undefined = chargement, null = visiteur
const AuthContext = createContext<{ user: Me | null | undefined; setToken: (t: string | null) => void }>({
  user: undefined,
  setToken: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null | undefined>(undefined);

  const load = useCallback(() => {
    if (!localStorage.getItem('token')) return setUser(null);
    api<Me>('/auth/me').then(setUser, () => {
      localStorage.removeItem('token');
      setUser(null);
    });
  }, []);

  useEffect(load, [load]);

  const setToken = (t: string | null) => {
    if (t) localStorage.setItem('token', t);
    else localStorage.removeItem('token');
    setUser(undefined); // « chargement » plutôt que « non connecté » pendant la relecture du profil
    load();
  };

  return <AuthContext.Provider value={{ user, setToken }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export const homeFor = (role: Role) => (role === 'ADMIN' ? '/admin' : role === 'RENTER' ? '/loueur' : '/compte');

/** Affiche le contenu uniquement pour un utilisateur connecté (et du bon rôle si précisé). */
export function RequireAuth({ role, children }: { role?: Role; children: (user: Me) => ReactNode }) {
  const { user } = useAuth();
  if (user === undefined) return <p className="p-10 text-center text-slate-500">Chargement…</p>;
  if (!user)
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="mb-4">Vous devez être connecté pour accéder à cette page.</p>
        <Link className="btn-primary" href="/connexion">
          Se connecter
        </Link>
      </div>
    );
  if (role && user.role !== role)
    return <p className="p-10 text-center text-slate-500">Cette page est réservée à un autre type de compte.</p>;
  return <>{children(user)}</>;
}
