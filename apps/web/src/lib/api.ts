'use client';
import { useCallback, useEffect, useState } from 'react';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const res = await fetch(API_URL + path, {
    method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? `Erreur ${res.status}`);
  return data;
}

/** Envoie une photo d'annonce ; renvoie son URL publique. */
export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.append('file', file);
  const res = await fetch(`${API_URL}/renter/uploads`, {
    method: 'POST',
    headers: { authorization: `Bearer ${localStorage.getItem('token')}` },
    body,
  });
  const data = await res.json().catch(() => null);
  if (res.status === 413) throw new Error('Image trop lourde (5 Mo maximum)');
  if (!res.ok) throw new Error(data?.message ?? `Erreur ${res.status}`);
  return data.url;
}

/** Charge une ressource ; `reload()` la relit après une action. */
export function useApi<T = any>(path: string | null) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const reload = useCallback(() => {
    if (!path) return;
    api<T>(path).then(
      (d) => {
        setData(d);
        setError(undefined);
      },
      (e) => setError(e.message),
    );
  }, [path]);
  useEffect(reload, [reload]);
  return { data, error, reload };
}

/** Exécute une action, affiche l'erreur éventuelle et recharge. */
export function useAction(after?: () => void) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
      after?.();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { run, error, busy };
}

export const euros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export const dateFr = (d: string) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'UTC' });

export const today = () => new Date().toISOString().slice(0, 10);

export const BOOKING_STATUS: Record<string, [string, string]> = {
  PENDING: ['En attente du loueur', 'bg-amber-100 text-amber-800'],
  ACCEPTED: ['Acceptée – à payer', 'bg-blue-100 text-blue-800'],
  REFUSED: ['Refusée', 'bg-red-100 text-red-700'],
  PAID: ['Payée', 'bg-emerald-100 text-emerald-800'],
  COMPLETED: ['Terminée', 'bg-slate-200 text-slate-700'],
  CANCELLED: ['Annulée', 'bg-slate-100 text-slate-500'],
};

export const QUOTE_STATUS: Record<string, [string, string]> = {
  REQUESTED: ['Demandé', 'bg-amber-100 text-amber-800'],
  PROPOSED: ['Proposition envoyée', 'bg-blue-100 text-blue-800'],
  ACCEPTED: ['Accepté', 'bg-emerald-100 text-emerald-800'],
  DECLINED: ['Refusé', 'bg-slate-100 text-slate-500'],
};

export const CATEGORY_ICON: Record<string, string> = {
  photobooth: '📸',
  'jeux-de-table': '⚽',
  gaming: '🎮',
  animations: '🎪',
  mobilier: '🪑',
  audiovisuel: '🔊',
};
