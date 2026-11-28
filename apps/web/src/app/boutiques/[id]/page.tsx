'use client';
import { useParams } from 'next/navigation';
import { ProductCard, type ProductSummary } from '@/components/ui';
import { useApi } from '@/lib/api';

export default function ShopPage() {
  const { id } = useParams<{ id: string }>();
  const { data: shop, error } = useApi<{ name: string; city: string; description: string; products: ProductSummary[] }>(`/shops/${id}`);
  if (error) return <p className="p-10 text-center text-slate-600">{error}</p>;
  if (!shop) return <p className="p-10 text-center text-slate-500">Chargement…</p>;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold">{shop.name}</h1>
      <p className="text-slate-600">📍 {shop.city}</p>
      <p className="mt-3 max-w-2xl text-slate-700">{shop.description}</p>
      <h2 className="mb-4 mt-8 text-xl font-semibold">Matériel proposé ({shop.products.length})</h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {shop.products.map((p) => <ProductCard key={p.id} p={p} />)}
      </div>
    </div>
  );
}
