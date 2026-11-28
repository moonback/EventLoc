'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, ErrorText, Stat, Tabs } from '@/components/ui';
import { BOOKING_STATUS, api, dateFr, euros, useAction, useApi } from '@/lib/api';
import { RequireAuth, useAuth } from '@/lib/auth';

type Tab = 'stats' | 'users' | 'products' | 'categories' | 'bookings' | 'settings';
const ROLE_LABEL = { CLIENT: 'Client', RENTER: 'Loueur', ADMIN: 'Admin' } as const;

function Stats() {
  const { data: s } = useApi<any>('/admin/stats');
  if (!s) return <p className="text-slate-500">Chargement…</p>;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Volume d’affaires (payé)" value={euros(s.volumeCents)} />
        <Stat label="Commissions EventLoc" value={euros(s.commissionCents)} />
        <Stat label="Utilisateurs" value={s.users} />
        <Stat label="Loueurs / boutiques" value={`${s.renters} / ${s.shops}`} />
        <Stat label="Annonces" value={s.products} />
        <Stat label="Réservations" value={Object.values<number>(s.bookingsByStatus).reduce((a, b) => a + b, 0)} />
      </div>
      <div className="card">
        <h2 className="mb-3 font-semibold">Réservations par statut</h2>
        <div className="flex flex-wrap gap-3">
          {Object.entries(BOOKING_STATUS).map(([k]) => (
            <span key={k} className="flex items-center gap-2"><Badge map={BOOKING_STATUS} value={k} /> {s.bookingsByStatus[k] ?? 0}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Users() {
  const { user: me } = useAuth();
  const users = useApi<any[]>('/admin/users');
  const action = useAction(users.reload);
  const patch = (id: string, body: object) => action.run(() => api(`/admin/users/${id}`, { method: 'PATCH', body }));
  return (
    <div className="card overflow-x-auto p-0">
      <ErrorText error={action.error} />
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-600">
          <tr><th className="p-3">Nom</th><th className="p-3">E-mail</th><th className="p-3">Rôle</th><th className="p-3">Boutique</th><th className="p-3">Statut</th><th className="p-3" /></tr>
        </thead>
        <tbody>
          {users.data?.map((u) => (
            <tr key={u.id} className="border-t border-slate-100">
              <td className="p-3 font-medium">{u.name}</td>
              <td className="p-3">{u.email}</td>
              <td className="p-3">
                <label className="sr-only" htmlFor={`r-${u.id}`}>Rôle de {u.name}</label>
                <select id={`r-${u.id}`} className="input py-1" value={u.role} disabled={u.id === me?.id} onChange={(e) => patch(u.id, { role: e.target.value })}>
                  {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </td>
              <td className="p-3">{u.shop?.name ?? '—'}</td>
              <td className="p-3">{u.banned ? <span className="badge bg-red-100 text-red-700">Suspendu</span> : <span className="badge bg-emerald-100 text-emerald-800">Actif</span>}</td>
              <td className="p-3 text-right">
                {u.id !== me?.id && (
                  <button className={u.banned ? 'btn-outline' : 'btn-danger'} disabled={action.busy} onClick={() => patch(u.id, { banned: !u.banned })}>
                    {u.banned ? 'Réactiver' : 'Suspendre'}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Products() {
  const products = useApi<any[]>('/admin/products');
  const action = useAction(products.reload);
  return (
    <div className="space-y-2">
      <ErrorText error={action.error} />
      {products.data?.map((p) => (
        <div key={p.id} className="card flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <Link href={`/produits/${p.id}`} className="font-medium hover:underline">{p.title}</Link>
            <p className="text-sm text-slate-600">{p.shop.name} · {p.category.name} · {euros(p.pricePerDayCents)} / jour</p>
          </div>
          <div className="flex items-center gap-3">
            {p.status === 'SUSPENDED' ? <span className="badge bg-red-100 text-red-700">Suspendue</span> : <span className="badge bg-emerald-100 text-emerald-800">En ligne</span>}
            <button className={p.status === 'ACTIVE' ? 'btn-danger' : 'btn-outline'} disabled={action.busy}
              onClick={() => action.run(() => api(`/admin/products/${p.id}`, { method: 'PATCH', body: { status: p.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } }))}>
              {p.status === 'ACTIVE' ? 'Suspendre' : 'Rétablir'}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Categories() {
  const categories = useApi<any[]>('/categories');
  const [form, setForm] = useState({ name: '', slug: '' });
  const action = useAction(() => {
    setForm({ name: '', slug: '' });
    categories.reload();
  });
  const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (
    <div className="space-y-4">
      <form className="card flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); action.run(() => api('/admin/categories', { body: form })); }}>
        <div className="flex-1">
          <label className="label" htmlFor="c-name">Nouvelle catégorie</label>
          <input id="c-name" className="input" value={form.name} onChange={(e) => setForm({ name: e.target.value, slug: slugify(e.target.value) })} required />
        </div>
        <div>
          <label className="label" htmlFor="c-slug">Slug</label>
          <input id="c-slug" className="input" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} required />
        </div>
        <button className="btn-primary" disabled={action.busy}>Ajouter</button>
      </form>
      <ErrorText error={action.error} />
      {categories.data?.map((c) => (
        <div key={c.id} className="card flex items-center justify-between py-3">
          <div>
            <p className="font-medium">{c.name}</p>
            <p className="text-sm text-slate-500">/{c.slug} · {c._count.products} annonce(s) en ligne</p>
          </div>
          <div className="flex gap-2">
            <button className="btn-outline" onClick={() => {
              const name = prompt('Nouveau nom', c.name);
              if (name) action.run(() => api(`/admin/categories/${c.id}`, { method: 'PATCH', body: { name } }));
            }}>Renommer</button>
            <button className="btn-danger" disabled={action.busy} onClick={() => confirm(`Supprimer « ${c.name} » ?`) && action.run(() => api(`/admin/categories/${c.id}`, { method: 'DELETE' }))}>Supprimer</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Bookings() {
  const { data } = useApi<any[]>('/admin/bookings');
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-slate-600">
          <tr><th className="p-3">Date</th><th className="p-3">Client</th><th className="p-3">Matériel</th><th className="p-3">Période</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Commission</th><th className="p-3">Statut</th></tr>
        </thead>
        <tbody>
          {data?.map((b) => (
            <tr key={b.id} className="border-t border-slate-100">
              <td className="p-3">{dateFr(b.createdAt)}</td>
              <td className="p-3">{b.client.name}</td>
              <td className="p-3">{b.product.title}<br /><span className="text-slate-500">{b.product.shop.name}</span></td>
              <td className="p-3">{dateFr(b.startDate)} → {dateFr(b.endDate)}</td>
              <td className="p-3 text-right">{euros(b.totalCents)}</td>
              <td className="p-3 text-right">{b.commissionCents != null ? `${euros(b.commissionCents)} (${b.commissionPercent} %)` : '—'}</td>
              <td className="p-3"><Badge map={BOOKING_STATUS} value={b.status} />{b.stripeSessionId && <p className="mt-1 text-xs text-slate-400">Stripe ✔</p>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Settings() {
  const { data } = useApi<{ commissionPercent: number }>('/admin/settings');
  const [value, setValue] = useState('');
  const [saved, setSaved] = useState(false);
  const action = useAction(() => setSaved(true));
  useEffect(() => {
    if (data) setValue(String(data.commissionPercent));
  }, [data]);
  return (
    <form className="card max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); setSaved(false); action.run(() => api('/admin/settings', { method: 'PUT', body: { commissionPercent: Number(value) } })); }}>
      <h2 className="text-lg font-semibold">Commission de la plateforme</h2>
      <div>
        <label className="label" htmlFor="commission">Taux de commission (%)</label>
        <input id="commission" type="number" min={0} max={50} className="input" value={value} onChange={(e) => setValue(e.target.value)} required />
        <p className="mt-1 text-xs text-slate-500">S’applique aux réservations acceptées à partir de maintenant ; les réservations existantes gardent leur taux.</p>
      </div>
      <button className="btn-primary" disabled={action.busy}>Enregistrer</button>
      {saved && <span className="ml-3 text-sm text-emerald-700">✔ Enregistré</span>}
      <ErrorText error={action.error} />
    </form>
  );
}

function Admin() {
  const [tab, setTab] = useState<Tab>('stats');
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">Administration</h1>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          ['stats', 'Activité'],
          ['users', 'Utilisateurs'],
          ['products', 'Annonces'],
          ['categories', 'Catégories'],
          ['bookings', 'Réservations & paiements'],
          ['settings', 'Commission'],
        ]}
      />
      {tab === 'stats' && <Stats />}
      {tab === 'users' && <Users />}
      {tab === 'products' && <Products />}
      {tab === 'categories' && <Categories />}
      {tab === 'bookings' && <Bookings />}
      {tab === 'settings' && <Settings />}
    </div>
  );
}

export default function Page() {
  return <RequireAuth role="ADMIN">{() => <Admin />}</RequireAuth>;
}
