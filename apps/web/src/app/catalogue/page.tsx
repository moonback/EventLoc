'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ProductCard, type ProductSummary } from '@/components/ui';
import { useApi } from '@/lib/api';

function Catalogue() {
  const params = useSearchParams();
  const router = useRouter();
  const [filters, setFilters] = useState({
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    city: params.get('city') ?? '',
    sort: params.get('sort') ?? 'recent',
  });
  const query = new URLSearchParams(Object.entries(Object.fromEntries(params)).filter(([, v]) => v)).toString();
  const { data: products, error } = useApi<ProductSummary[]>(`/products?${query}`);
  const { data: categories } = useApi<{ id: string; name: string; slug: string }[]>('/categories');

  const apply = (next = filters) => {
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v));
    router.push(`/catalogue?${qs}`);
  };
  const set = (k: keyof typeof filters, v: string, now = false) => {
    const next = { ...filters, [k]: v };
    setFilters(next);
    if (now) apply(next);
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:grid-cols-[240px_1fr]">
      <form
        className="card h-fit space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <h1 className="text-lg font-semibold">Filtres</h1>
        <div>
          <label className="label" htmlFor="f-q">Mot-clé</label>
          <input id="f-q" className="input" value={filters.q} onChange={(e) => set('q', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="f-cat">Catégorie</label>
          <select id="f-cat" className="input" value={filters.category} onChange={(e) => set('category', e.target.value, true)}>
            <option value="">Toutes</option>
            {categories?.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-city">Ville</label>
          <input id="f-city" className="input" value={filters.city} onChange={(e) => set('city', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="f-sort">Trier par</label>
          <select id="f-sort" className="input" value={filters.sort} onChange={(e) => set('sort', e.target.value, true)}>
            <option value="recent">Plus récents</option>
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
          </select>
        </div>
        <button className="btn-primary w-full">Appliquer</button>
      </form>

      <section>
        <p className="mb-4 text-sm text-slate-500" aria-live="polite">
          {products ? `${products.length} résultat${products.length > 1 ? 's' : ''}` : 'Chargement…'}
        </p>
        {error && <p className="text-red-700">{error}</p>}
        {products?.length === 0 && <p className="card text-slate-600">Aucune annonce ne correspond à votre recherche.</p>}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products?.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </section>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Catalogue />
    </Suspense>
  );
}
