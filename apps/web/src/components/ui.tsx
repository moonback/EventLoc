'use client';
import Link from 'next/link';
import { CATEGORY_ICON, euros } from '@/lib/api';

export function Badge({ map, value }: { map: Record<string, [string, string]>; value: string }) {
  const [label, cls] = map[value] ?? [value, 'bg-slate-100 text-slate-600'];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function ErrorText({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {error}
    </p>
  ) : null;
}

export function Stars({ rating, count }: { rating: number | null; count?: number }) {
  if (rating == null) return <span className="text-sm text-slate-400">Pas encore d’avis</span>;
  return (
    <span className="text-sm text-amber-600" aria-label={`${rating.toFixed(1)} sur 5`}>
      ★ {rating.toFixed(1)}
      {count != null && <span className="text-slate-500"> ({count})</span>}
    </span>
  );
}

export function ProductImage({ url, slug, className = '' }: { url?: string; slug?: string; className?: string }) {
  if (url) return <img src={url} alt="" className={`object-cover ${className}`} />;
  return (
    <div
      aria-hidden
      className={`flex items-center justify-center bg-gradient-to-br from-brand-100 to-amber-100 text-5xl ${className}`}
    >
      {CATEGORY_ICON[slug ?? ''] ?? '🎉'}
    </div>
  );
}

export interface ProductSummary {
  id: string;
  title: string;
  imageUrl: string;
  city: string;
  pricePerDayCents: number;
  deliveryAvailable: boolean;
  rating: number | null;
  reviewCount: number;
  category: { slug: string; name: string };
  shop?: { name: string };
}

export function ProductCard({ p }: { p: ProductSummary }) {
  return (
    <Link
      href={`/produits/${p.id}`}
      className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <ProductImage url={p.imageUrl} slug={p.category.slug} className="h-40 w-full" />
      <div className="space-y-1 p-4">
        <p className="text-xs uppercase tracking-wide text-brand-600">{p.category.name}</p>
        <h3 className="font-semibold text-slate-900 group-hover:text-brand-700">{p.title}</h3>
        <p className="text-sm text-slate-500">
          📍 {p.city}
          {p.shop && <> · {p.shop.name}</>}
        </p>
        <div className="flex items-center justify-between pt-1">
          <span className="font-semibold">
            {euros(p.pricePerDayCents)} <span className="text-sm font-normal text-slate-500">/ jour</span>
          </span>
          <Stars rating={p.rating} count={p.reviewCount} />
        </div>
        {p.deliveryAvailable && <p className="text-xs text-emerald-700">🚚 Livraison possible</p>}
      </div>
    </Link>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: [T, string][];
  value: T;
  onChange: (t: T) => void;
}) {
  return (
    <div role="tablist" className="mb-6 flex flex-wrap gap-1 border-b border-slate-200">
      {tabs.map(([key, label]) => (
        <button
          key={key}
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={`-mb-px cursor-pointer border-b-2 px-4 py-2 text-sm font-medium ${
            value === key ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
