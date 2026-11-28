'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Badge, ErrorText, Stat, Tabs } from '@/components/ui';
import { BOOKING_STATUS, QUOTE_STATUS, api, dateFr, euros, uploadImage, useAction, useApi } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';

type Tab = 'dashboard' | 'shop' | 'products' | 'bookings' | 'quotes';
interface Shop {
  id: string;
  name: string;
  description: string;
  city: string;
  stripeOnboarded: boolean;
}
interface Product {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  imageUrl: string;
  city: string;
  pricePerDayCents: number;
  stock: number;
  deliveryAvailable: boolean;
  deliveryPriceCents: number;
  installationPriceCents: number;
  status: string;
  category: { name: string };
}

const toCents = (v: string) => Math.round(Number(v.replace(',', '.')) * 100) || 0;
const toEuros = (c: number) => (c / 100).toString();

function ShopForm({ shop, onSaved }: { shop: Shop | null; onSaved: () => void }) {
  const [form, setForm] = useState({ name: shop?.name ?? '', description: shop?.description ?? '', city: shop?.city ?? '' });
  const [saved, setSaved] = useState(false);
  const action = useAction(() => {
    setSaved(true);
    onSaved();
  });
  return (
    <form className="card max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); action.run(() => api('/renter/shop', { method: 'PUT', body: form })); }}>
      <h2 className="text-lg font-semibold">{shop ? 'Ma boutique' : 'Créez votre boutique pour commencer'}</h2>
      <div>
        <label className="label" htmlFor="s-name">Nom de la boutique</label>
        <input id="s-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} />
      </div>
      <div>
        <label className="label" htmlFor="s-city">Ville</label>
        <input id="s-city" className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required minLength={2} />
      </div>
      <div>
        <label className="label" htmlFor="s-desc">Présentation</label>
        <textarea id="s-desc" className="input" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </div>
      <button className="btn-primary" disabled={action.busy}>Enregistrer</button>
      {saved && <span className="ml-3 text-sm text-emerald-700">✔ Enregistré</span>}
      <ErrorText error={action.error} />
    </form>
  );
}

function ProductForm({ product, city, onDone }: { product?: Product; city: string; onDone: () => void }) {
  const { data: categories } = useApi<{ id: string; name: string }[]>('/categories');
  const [f, setF] = useState({
    title: product?.title ?? '',
    description: product?.description ?? '',
    categoryId: product?.categoryId ?? '',
    imageUrl: product?.imageUrl ?? '',
    city: product?.city ?? city,
    price: product ? toEuros(product.pricePerDayCents) : '',
    stock: product?.stock ?? 1,
    deliveryAvailable: product?.deliveryAvailable ?? false,
    delivery: product ? toEuros(product.deliveryPriceCents) : '0',
    installation: product ? toEuros(product.installationPriceCents) : '0',
  });
  const action = useAction(onDone);
  const upload = useAction();
  // Forme fonctionnelle : l'upload se termine après d'autres saisies, il ne doit pas les écraser.
  const set = (k: keyof typeof f, v: string | number | boolean) => setF((prev) => ({ ...prev, [k]: v }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      title: f.title,
      description: f.description,
      categoryId: f.categoryId,
      imageUrl: f.imageUrl,
      city: f.city,
      pricePerDayCents: toCents(f.price),
      stock: Number(f.stock),
      deliveryAvailable: f.deliveryAvailable,
      deliveryPriceCents: f.deliveryAvailable ? toCents(f.delivery) : 0,
      installationPriceCents: f.deliveryAvailable ? toCents(f.installation) : 0,
    };
    action.run(() => (product ? api(`/renter/products/${product.id}`, { method: 'PUT', body }) : api('/renter/products', { body })));
  };
  return (
    <form className="card grid gap-4 md:grid-cols-2" onSubmit={submit}>
      <h3 className="text-lg font-semibold md:col-span-2">{product ? 'Modifier l’annonce' : 'Nouvelle annonce'}</h3>
      <div className="md:col-span-2">
        <label className="label" htmlFor="p-title">Titre</label>
        <input id="p-title" className="input" value={f.title} onChange={(e) => set('title', e.target.value)} required minLength={3} />
      </div>
      <div className="md:col-span-2">
        <label className="label" htmlFor="p-desc">Description</label>
        <textarea id="p-desc" className="input" rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} required minLength={10} />
      </div>
      <div>
        <label className="label" htmlFor="p-cat">Catégorie</label>
        <select id="p-cat" className="input" value={f.categoryId} onChange={(e) => set('categoryId', e.target.value)} required>
          <option value="">Choisir…</option>
          {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="p-city">Ville</label>
        <input id="p-city" className="input" value={f.city} onChange={(e) => set('city', e.target.value)} required />
      </div>
      <div>
        <label className="label" htmlFor="p-price">Prix par jour (€)</label>
        <input id="p-price" className="input" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} required />
      </div>
      <div>
        <label className="label" htmlFor="p-stock">Stock (unités)</label>
        <input id="p-stock" type="number" min={1} className="input" value={f.stock} onChange={(e) => set('stock', e.target.value)} required />
      </div>
      <div className="md:col-span-2">
        <label className="label" htmlFor="p-img">Photo (JPEG, PNG ou WebP, 5 Mo max.)</label>
        <div className="flex items-center gap-4">
          {f.imageUrl ? (
            <img src={f.imageUrl} alt="Aperçu de la photo" className="h-20 w-28 rounded-lg object-cover" />
          ) : (
            <div className="flex h-20 w-28 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">Aucune photo</div>
          )}
          <div className="space-y-1">
            <input id="p-img" type="file" accept="image/jpeg,image/png,image/webp" disabled={upload.busy}
              className="text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-brand-700"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.run(async () => set('imageUrl', await uploadImage(file)));
              }} />
            {upload.busy && <p className="text-xs text-slate-500">Envoi en cours…</p>}
            {f.imageUrl && (
              <button type="button" className="block cursor-pointer text-xs text-red-700 hover:underline" onClick={() => set('imageUrl', '')}>Retirer la photo</button>
            )}
          </div>
        </div>
        <ErrorText error={upload.error} />
      </div>
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input type="checkbox" checked={f.deliveryAvailable} onChange={(e) => set('deliveryAvailable', e.target.checked)} />
        Je propose la livraison et l’installation
      </label>
      {f.deliveryAvailable && (
        <>
          <div>
            <label className="label" htmlFor="p-del">Prix livraison (€)</label>
            <input id="p-del" className="input" inputMode="decimal" value={f.delivery} onChange={(e) => set('delivery', e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-inst">Prix installation (€, 0 = non proposée)</label>
            <input id="p-inst" className="input" inputMode="decimal" value={f.installation} onChange={(e) => set('installation', e.target.value)} />
          </div>
        </>
      )}
      <div className="flex gap-2 md:col-span-2">
        <button className="btn-primary" disabled={action.busy || upload.busy}>{product ? 'Enregistrer' : 'Publier l’annonce'}</button>
        <button type="button" className="btn-outline" onClick={onDone}>Annuler</button>
      </div>
      <div className="md:col-span-2"><ErrorText error={action.error} /></div>
    </form>
  );
}

function Products({ shop }: { shop: Shop }) {
  const products = useApi<Product[]>('/renter/products');
  const [editing, setEditing] = useState<Product | 'new'>();
  const action = useAction(products.reload);
  const close = () => {
    setEditing(undefined);
    products.reload();
  };
  if (editing) return <ProductForm product={editing === 'new' ? undefined : editing} city={shop.city} onDone={close} />;
  return (
    <div className="space-y-3">
      <button className="btn-primary" onClick={() => setEditing('new')}>+ Ajouter une annonce</button>
      <ErrorText error={action.error} />
      {products.data?.length === 0 && <p className="card text-slate-600">Aucune annonce pour le moment.</p>}
      {products.data?.map((p) => (
        <div key={p.id} className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href={`/produits/${p.id}`} className="font-semibold hover:underline">{p.title}</Link>
            <p className="text-sm text-slate-600">{p.category.name} · {euros(p.pricePerDayCents)} / jour · stock {p.stock}</p>
            {p.status === 'SUSPENDED' && <span className="badge mt-1 bg-red-100 text-red-700">Suspendue par la modération</span>}
          </div>
          <div className="flex gap-2">
            <button className="btn-outline" onClick={() => setEditing(p)}>Modifier</button>
            <button className="btn-danger" disabled={action.busy} onClick={() => confirm('Supprimer cette annonce ?') && action.run(() => api(`/renter/products/${p.id}`, { method: 'DELETE' }))}>Supprimer</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Bookings({ onChange }: { onChange: () => void }) {
  const bookings = useApi<any[]>('/renter/bookings');
  const action = useAction(() => {
    bookings.reload();
    onChange();
  });
  const act = (id: string, verb: string) => action.run(() => api(`/renter/bookings/${id}/${verb}`, { method: 'POST' }));
  return (
    <div className="space-y-3">
      <ErrorText error={action.error} />
      {bookings.data?.length === 0 && <p className="card text-slate-600">Aucune réservation reçue.</p>}
      {bookings.data?.map((b) => (
        <div key={b.id} className="card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{b.product.title} · ×{b.quantity}</p>
              <p className="text-sm text-slate-600">
                {b.client.name} · du {dateFr(b.startDate)} au {dateFr(b.endDate)}
              </p>
              {(b.delivery || b.installation) && (
                <p className="text-sm text-slate-600">
                  🚚 {b.delivery && 'Livraison'} {b.installation && '+ installation'} — {b.address}
                </p>
              )}
              <p className="mt-1 font-semibold">
                {euros(b.totalCents)}
                {b.commissionCents != null && (
                  <span className="text-sm font-normal text-slate-500"> · vous recevez {euros(b.totalCents - b.commissionCents)} (commission {b.commissionPercent} %)</span>
                )}
              </p>
            </div>
            <Badge map={BOOKING_STATUS} value={b.status} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {b.status === 'PENDING' && (
              <>
                <button className="btn-primary" disabled={action.busy} onClick={() => act(b.id, 'accept')}>Accepter</button>
                <button className="btn-danger" disabled={action.busy} onClick={() => act(b.id, 'refuse')}>Refuser</button>
              </>
            )}
            {b.status === 'PAID' && <button className="btn-primary" disabled={action.busy} onClick={() => act(b.id, 'complete')}>Marquer comme terminée</button>}
            <Link href={`/messages?u=${b.client.id}`} className="btn-outline">💬 Client</Link>
          </div>
        </div>
      ))}
    </div>
  );
}

function Quotes() {
  const quotes = useApi<any[]>('/renter/quotes');
  const [price, setPrice] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<Record<string, string>>({});
  const action = useAction(quotes.reload);
  return (
    <div className="space-y-3">
      <ErrorText error={action.error} />
      {quotes.data?.length === 0 && <p className="card text-slate-600">Aucune demande de devis.</p>}
      {quotes.data?.map((q) => (
        <div key={q.id} className="card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{q.product.title} · ×{q.quantity}</p>
              <p className="text-sm text-slate-600">{q.client.name} · du {dateFr(q.startDate)} au {dateFr(q.endDate)}{q.delivery && ` · livraison : ${q.address}`}</p>
              <p className="mt-1 text-sm italic">« {q.message} »</p>
              {q.priceCents != null && <p className="mt-1 text-sm">Votre proposition : <strong>{euros(q.priceCents)}</strong></p>}
            </div>
            <Badge map={QUOTE_STATUS} value={q.status} />
          </div>
          {['REQUESTED', 'PROPOSED'].includes(q.status) && (
            <form
              className="mt-3 grid gap-2 sm:grid-cols-[140px_1fr_auto_auto]"
              onSubmit={(e) => {
                e.preventDefault();
                action.run(() => api(`/renter/quotes/${q.id}/propose`, { body: { priceCents: toCents(price[q.id] ?? ''), renterMessage: msg[q.id] ?? '' } }));
              }}
            >
              <label className="sr-only" htmlFor={`qp-${q.id}`}>Prix proposé (€)</label>
              <input id={`qp-${q.id}`} className="input" inputMode="decimal" placeholder="Prix (€)" value={price[q.id] ?? ''} onChange={(e) => setPrice({ ...price, [q.id]: e.target.value })} required />
              <label className="sr-only" htmlFor={`qm-${q.id}`}>Message</label>
              <input id={`qm-${q.id}`} className="input" placeholder="Message (facultatif)" value={msg[q.id] ?? ''} onChange={(e) => setMsg({ ...msg, [q.id]: e.target.value })} />
              <button className="btn-primary" disabled={action.busy}>{q.status === 'PROPOSED' ? 'Modifier' : 'Proposer'}</button>
              <button type="button" className="btn-danger" disabled={action.busy} onClick={() => action.run(() => api(`/renter/quotes/${q.id}/decline`, { method: 'POST' }))}>Décliner</button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}

function Dashboard({ shop, simulated }: { shop: Shop; simulated: boolean }) {
  const { data: s, reload } = useApi<any>('/renter/stats');
  const status = useApi<{ onboarded: boolean; simulated: boolean }>('/renter/stripe/status');
  const action = useAction();
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Revenus nets" value={s ? euros(s.netCents) : '…'} />
        <Stat label={`Commission EventLoc (${s?.commissionPercent ?? '…'} %)`} value={s ? euros(s.commissionCents) : '…'} />
        <Stat label="Réservations en attente" value={s?.pendingBookings ?? '…'} />
        <Stat label="Devis à traiter" value={s?.pendingQuotes ?? '…'} />
      </div>
      <div className="card">
        <h2 className="text-lg font-semibold">Paiements en ligne</h2>
        {simulated ? (
          <p className="mt-1 text-sm text-amber-700">
            Mode <strong>paiement simulé</strong> : aucune clé Stripe n’est configurée sur le serveur, les paiements sont validés sans transaction réelle.
          </p>
        ) : status.data?.onboarded ? (
          <p className="mt-1 text-sm text-emerald-700">✔ Votre compte Stripe est actif : vous recevez vos paiements automatiquement.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-600">Activez Stripe pour recevoir les paiements de vos clients (versements automatiques, commission déduite).</p>
            <button className="btn-primary mt-3" disabled={action.busy}
              onClick={() => action.run(async () => { window.location.href = (await api<{ url: string }>('/renter/stripe/onboard', { method: 'POST' })).url; })}>
              Activer les paiements Stripe
            </button>
          </>
        )}
        <ErrorText error={action.error} />
      </div>
      <p className="text-sm text-slate-500">
        Votre vitrine publique : <Link href={`/boutiques/${shop.id}`} className="text-brand-700 hover:underline">{shop.name}</Link>
        <button className="ml-3 cursor-pointer text-brand-700 hover:underline" onClick={reload}>Actualiser</button>
      </p>
    </div>
  );
}

function RenterSpace() {
  const { data, reload } = useApi<{ shop: Shop | null; paymentsSimulated: boolean }>('/renter/shop');
  const [tab, setTab] = useState<Tab>('dashboard');
  if (!data) return <p className="p-10 text-center text-slate-500">Chargement…</p>;
  if (!data.shop)
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <ShopForm shop={null} onSaved={reload} />
      </div>
    );
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">Espace loueur — {data.shop.name}</h1>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          ['dashboard', 'Tableau de bord'],
          ['bookings', 'Réservations'],
          ['quotes', 'Devis'],
          ['products', 'Annonces & stock'],
          ['shop', 'Boutique'],
        ]}
      />
      {tab === 'dashboard' && <Dashboard shop={data.shop} simulated={data.paymentsSimulated} />}
      {tab === 'shop' && <ShopForm shop={data.shop} onSaved={reload} />}
      {tab === 'products' && <Products shop={data.shop} />}
      {tab === 'bookings' && <Bookings onChange={reload} />}
      {tab === 'quotes' && <Quotes />}
    </div>
  );
}

export default function Page() {
  return <RequireAuth role="RENTER">{() => <RenterSpace />}</RequireAuth>;
}
