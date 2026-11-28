'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ErrorText, ProductImage, Stars } from '@/components/ui';
import { api, dateFr, euros, today, useAction, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Product {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  city: string;
  pricePerDayCents: number;
  stock: number;
  deliveryAvailable: boolean;
  deliveryPriceCents: number;
  installationPriceCents: number;
  rating: number | null;
  reviewCount: number;
  category: { name: string; slug: string };
  shop: { id: string; name: string; city: string; description: string; ownerId: string };
  reviews: { id: string; rating: number; comment: string; createdAt: string; client: { name: string } }[];
}

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { data: p, error } = useApi<Product>(`/products/${id}`);
  const [form, setForm] = useState({
    startDate: today(),
    endDate: today(),
    quantity: 1,
    delivery: false,
    installation: false,
    address: '',
    message: '',
  });
  const [quoteMode, setQuoteMode] = useState(false);
  const [estimate, setEstimate] = useState<{ available: number; days: number; totalCents: number }>();
  const [done, setDone] = useState<string>();
  const action = useAction();

  useEffect(() => {
    if (!p) return;
    const qs = new URLSearchParams({
      start: form.startDate,
      end: form.endDate,
      quantity: String(form.quantity),
      delivery: String(form.delivery),
      installation: String(form.installation),
    });
    api(`/products/${id}/availability?${qs}`).then(setEstimate, () => setEstimate(undefined));
  }, [p, id, form.startDate, form.endDate, form.quantity, form.delivery, form.installation]);

  if (error) return <p className="p-10 text-center text-slate-600">{error}</p>;
  if (!p) return <p className="p-10 text-center text-slate-500">Chargement…</p>;

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm({ ...form, [k]: v });
  const isOwner = user?.id === p.shop.ownerId;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push('/connexion');
    const { message, ...rental } = form;
    action.run(async () => {
      if (quoteMode) {
        await api('/quotes', { body: { productId: p.id, ...rental, message } });
        setDone('Votre demande de devis a été envoyée au loueur.');
      } else {
        await api('/bookings', { body: { productId: p.id, ...rental } });
        setDone('Votre demande de réservation a été envoyée. Vous pourrez payer dès que le loueur l’aura acceptée.');
      }
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <nav className="mb-4 text-sm text-slate-500">
        <Link href="/catalogue" className="hover:underline">Catalogue</Link> ›{' '}
        <Link href={`/catalogue?category=${p.category.slug}`} className="hover:underline">{p.category.name}</Link>
      </nav>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <ProductImage url={p.imageUrl} slug={p.category.slug} className="h-72 w-full rounded-xl md:h-96" />
          <div>
            <h1 className="text-3xl font-bold">{p.title}</h1>
            <p className="mt-1 text-slate-600">
              📍 {p.city} · <Stars rating={p.rating} count={p.reviewCount} />
            </p>
          </div>
          <p className="whitespace-pre-line text-slate-700">{p.description}</p>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            <li className="card py-3">📦 Stock : {p.stock} unité{p.stock > 1 ? 's' : ''}</li>
            <li className="card py-3">
              {p.deliveryAvailable ? `🚚 Livraison : ${euros(p.deliveryPriceCents)}` : '🏠 Retrait sur place uniquement'}
            </li>
            {p.deliveryAvailable && p.installationPriceCents > 0 && (
              <li className="card py-3">🛠️ Installation : {euros(p.installationPriceCents)}</li>
            )}
          </ul>
          <div className="card">
            <p className="text-sm text-slate-500">Proposé par</p>
            <Link href={`/boutiques/${p.shop.id}`} className="text-lg font-semibold text-brand-700 hover:underline">{p.shop.name}</Link>
            <p className="text-sm text-slate-600">{p.shop.description}</p>
            {user && !isOwner && (
              <Link href={`/messages?u=${p.shop.ownerId}`} className="btn-outline mt-3">💬 Contacter le loueur</Link>
            )}
          </div>
          <section>
            <h2 className="mb-3 text-xl font-semibold">Avis ({p.reviews.length})</h2>
            {p.reviews.length === 0 && <p className="text-sm text-slate-500">Aucun avis pour le moment.</p>}
            <ul className="space-y-3">
              {p.reviews.map((r) => (
                <li key={r.id} className="card">
                  <p className="text-amber-600">{'★'.repeat(r.rating)}<span className="text-slate-300">{'★'.repeat(5 - r.rating)}</span></p>
                  <p className="mt-1">{r.comment}</p>
                  <p className="mt-1 text-xs text-slate-500">{r.client.name} · {dateFr(r.createdAt)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="lg:sticky lg:top-20 lg:h-fit">
          <form className="card space-y-4" onSubmit={submit}>
            <p className="text-2xl font-bold">
              {euros(p.pricePerDayCents)} <span className="text-base font-normal text-slate-500">/ jour</span>
            </p>
            {done ? (
              <div className="space-y-3">
                <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{done}</p>
                <Link href="/compte" className="btn-primary w-full">Voir mes locations</Link>
              </div>
            ) : isOwner ? (
              <p className="text-sm text-slate-500">C’est votre annonce.</p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label" htmlFor="start">Du</label>
                    <input id="start" type="date" className="input" min={today()} value={form.startDate}
                      onChange={(e) => setForm({ ...form, startDate: e.target.value, endDate: e.target.value > form.endDate ? e.target.value : form.endDate })} required />
                  </div>
                  <div>
                    <label className="label" htmlFor="end">Au</label>
                    <input id="end" type="date" className="input" min={form.startDate} value={form.endDate} onChange={(e) => set('endDate', e.target.value)} required />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="qty">Quantité</label>
                  <input id="qty" type="number" className="input" min={1} max={p.stock} value={form.quantity} onChange={(e) => set('quantity', Math.max(1, Number(e.target.value)))} />
                </div>
                {p.deliveryAvailable && (
                  <fieldset className="space-y-2">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={form.delivery} onChange={(e) => set('delivery', e.target.checked)} />
                      Livraison (+{euros(p.deliveryPriceCents)})
                    </label>
                    {p.installationPriceCents > 0 && (
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={form.installation} onChange={(e) => set('installation', e.target.checked)} />
                        Installation (+{euros(p.installationPriceCents)})
                      </label>
                    )}
                    {(form.delivery || form.installation) && (
                      <div>
                        <label className="label" htmlFor="addr">Adresse de l’événement</label>
                        <input id="addr" className="input" value={form.address} onChange={(e) => set('address', e.target.value)} required />
                      </div>
                    )}
                  </fieldset>
                )}
                {quoteMode && (
                  <div>
                    <label className="label" htmlFor="msg">Votre besoin</label>
                    <textarea id="msg" className="input" rows={3} value={form.message} onChange={(e) => set('message', e.target.value)}
                      placeholder="Type d’événement, nombre d’invités, contraintes…" required minLength={5} />
                  </div>
                )}
                {estimate && (
                  <div className="rounded-lg bg-slate-50 p-3 text-sm" aria-live="polite">
                    {estimate.available >= form.quantity ? (
                      <p className="text-emerald-700">✔ Disponible ({estimate.available} libre{estimate.available > 1 ? 's' : ''})</p>
                    ) : (
                      <p className="text-red-700">✘ Indisponible sur ces dates ({estimate.available} libre{estimate.available > 1 ? 's' : ''})</p>
                    )}
                    {!quoteMode && (
                      <p className="mt-1 flex justify-between font-semibold">
                        <span>Total pour {estimate.days} jour{estimate.days > 1 ? 's' : ''}</span>
                        <span>{euros(estimate.totalCents)}</span>
                      </p>
                    )}
                  </div>
                )}
                <button className="btn-primary w-full" disabled={action.busy || (!!estimate && estimate.available < form.quantity && !quoteMode)}>
                  {user ? (quoteMode ? 'Envoyer la demande de devis' : 'Demander la réservation') : 'Se connecter pour réserver'}
                </button>
                <button type="button" className="w-full cursor-pointer text-sm text-brand-700 hover:underline" onClick={() => setQuoteMode(!quoteMode)}>
                  {quoteMode ? '← Réserver au tarif affiché' : 'Besoin d’un tarif sur mesure ? Demander un devis'}
                </button>
                <ErrorText error={action.error} />
              </>
            )}
          </form>
        </aside>
      </div>
    </div>
  );
}
