'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ProductCard, type ProductSummary } from '@/components/ui';
import { CATEGORY_ICON, useApi } from '@/lib/api';

export default function Home() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const { data: categories } = useApi<{ id: string; name: string; slug: string; _count: { products: number } }[]>('/categories');
  const { data: products, error } = useApi<ProductSummary[]>('/products');

  return (
    <>
      <section className="bg-gradient-to-br from-brand-700 via-brand-600 to-fuchsia-600 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <h1 className="max-w-2xl text-4xl font-bold leading-tight md:text-5xl">
            Louez le matériel de votre prochain événement
          </h1>
          <p className="mt-4 max-w-xl text-lg text-brand-100">
            Photobooths, baby-foot, consoles, mobilier, sono… Comparez les loueurs près de chez vous et réservez en ligne.
          </p>
          <form
            className="mt-8 flex max-w-2xl flex-col gap-2 rounded-xl bg-white p-2 shadow-lg sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/catalogue?${new URLSearchParams({ q, city })}`);
            }}
          >
            <label className="sr-only" htmlFor="q">Que cherchez-vous ?</label>
            <input id="q" className="input border-0 text-slate-900" placeholder="Photobooth, baby-foot…" value={q} onChange={(e) => setQ(e.target.value)} />
            <label className="sr-only" htmlFor="city">Ville</label>
            <input id="city" className="input border-0 text-slate-900 sm:max-w-48" placeholder="Ville" value={city} onChange={(e) => setCity(e.target.value)} />
            <button className="btn-primary">Rechercher</button>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="mb-6 text-2xl font-semibold">Catégories</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {categories?.map((c) => (
            <Link key={c.id} href={`/catalogue?category=${c.slug}`} className="card text-center transition hover:border-brand-500">
              <div className="text-3xl" aria-hidden>{CATEGORY_ICON[c.slug] ?? '🎉'}</div>
              <p className="mt-2 text-sm font-medium">{c.name}</p>
              <p className="text-xs text-slate-500">{c._count.products} annonce{c._count.products > 1 ? 's' : ''}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-semibold">Nouveautés</h2>
          <Link href="/catalogue" className="text-sm text-brand-700 hover:underline">Tout voir →</Link>
        </div>
        {error && <p className="text-red-700">Impossible de joindre l’API : {error}</p>}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products?.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </section>

      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-3">
          {[
            ['🔎', 'Trouvez', 'Recherchez par catégorie et par ville, comparez les prix et les avis.'],
            ['📅', 'Réservez', 'Choisissez vos dates, la livraison et l’installation, ou demandez un devis.'],
            ['💳', 'Payez en ligne', 'Paiement sécurisé : le loueur est payé, vous profitez de votre événement.'],
          ].map(([icon, title, text]) => (
            <div key={title}>
              <div className="text-3xl" aria-hidden>{icon}</div>
              <h3 className="mt-2 font-semibold">{title}</h3>
              <p className="text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-12">
          <div className="flex flex-col items-start justify-between gap-4 rounded-xl bg-brand-50 p-6 md:flex-row md:items-center">
            <div>
              <h3 className="text-lg font-semibold">Vous louez du matériel événementiel ?</h3>
              <p className="text-sm text-slate-600">Créez votre boutique, publiez vos annonces et recevez des réservations.</p>
            </div>
            <Link href="/inscription?role=RENTER" className="btn-primary">Devenir loueur</Link>
          </div>
        </div>
      </section>
    </>
  );
}
