'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Badge, ErrorText } from '@/components/ui';
import { BOOKING_STATUS, QUOTE_STATUS, api, dateFr, euros, useAction, useApi } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';

interface Booking {
  id: string;
  startDate: string;
  endDate: string;
  quantity: number;
  delivery: boolean;
  installation: boolean;
  totalCents: number;
  status: string;
  review: { rating: number } | null;
  product: { id: string; title: string; shop: { name: string; ownerId: string } };
}
interface Quote {
  id: string;
  startDate: string;
  endDate: string;
  quantity: number;
  message: string;
  priceCents: number | null;
  renterMessage: string | null;
  status: string;
  product: { id: string; title: string; shop: { name: string } };
}

function ReviewForm({ bookingId, onDone }: { bookingId: string; onDone: () => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const action = useAction(onDone);
  return (
    <form
      className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        action.run(() => api(`/bookings/${bookingId}/review`, { body: { rating, comment } }));
      }}
    >
      <fieldset className="flex items-center gap-1">
        <legend className="sr-only">Note</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} aria-label={`${n} étoile${n > 1 ? 's' : ''}`} onClick={() => setRating(n)}
            className={`cursor-pointer text-2xl ${n <= rating ? 'text-amber-500' : 'text-slate-300'}`}>★</button>
        ))}
      </fieldset>
      <label className="sr-only" htmlFor={`c-${bookingId}`}>Commentaire</label>
      <textarea id={`c-${bookingId}`} className="input" rows={2} placeholder="Votre avis sur le matériel et le loueur" value={comment} onChange={(e) => setComment(e.target.value)} required minLength={3} />
      <button className="btn-primary" disabled={action.busy}>Publier l’avis</button>
      <ErrorText error={action.error} />
    </form>
  );
}

function Account() {
  const params = useSearchParams();
  const bookings = useApi<Booking[]>('/bookings');
  const quotes = useApi<Quote[]>('/quotes');
  const [reviewing, setReviewing] = useState<string>();
  const action = useAction(() => {
    bookings.reload();
    quotes.reload();
  });

  const pay = (id: string) =>
    action.run(async () => {
      const { url } = await api<{ url: string }>(`/bookings/${id}/pay`, { method: 'POST' });
      window.location.href = url;
    });

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8">
      {params.get('paiement') === 'ok' && (
        <p className="rounded-lg bg-emerald-50 p-3 text-emerald-800">✔ Paiement enregistré, merci ! Le loueur prépare votre matériel.</p>
      )}
      {params.get('paiement') === 'annule' && <p className="rounded-lg bg-amber-50 p-3 text-amber-800">Paiement annulé.</p>}
      <ErrorText error={action.error} />

      <section>
        <h1 className="mb-4 text-2xl font-bold">Mes réservations</h1>
        {bookings.data?.length === 0 && (
          <p className="card text-slate-600">Aucune réservation. <Link href="/catalogue" className="text-brand-700 hover:underline">Parcourir le catalogue</Link></p>
        )}
        <ul className="space-y-3">
          {bookings.data?.map((b) => (
            <li key={b.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/produits/${b.product.id}`} className="font-semibold hover:underline">{b.product.title}</Link>
                  <p className="text-sm text-slate-600">
                    {b.product.shop.name} · du {dateFr(b.startDate)} au {dateFr(b.endDate)} · ×{b.quantity}
                    {b.delivery && ' · livraison'}
                    {b.installation && ' · installation'}
                  </p>
                  <p className="mt-1 font-semibold">{euros(b.totalCents)}</p>
                </div>
                <Badge map={BOOKING_STATUS} value={b.status} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {b.status === 'ACCEPTED' && <button className="btn-primary" disabled={action.busy} onClick={() => pay(b.id)}>💳 Payer {euros(b.totalCents)}</button>}
                {['PENDING', 'ACCEPTED'].includes(b.status) && (
                  <button className="btn-danger" disabled={action.busy} onClick={() => confirm('Annuler cette réservation ?') && action.run(() => api(`/bookings/${b.id}/cancel`, { method: 'POST' }))}>Annuler</button>
                )}
                {b.status === 'COMPLETED' && !b.review && reviewing !== b.id && (
                  <button className="btn-outline" onClick={() => setReviewing(b.id)}>★ Laisser un avis</button>
                )}
                {b.review && <span className="text-sm text-amber-600">Votre note : {'★'.repeat(b.review.rating)}</span>}
                <Link href={`/messages?u=${b.product.shop.ownerId}`} className="btn-outline">💬 Contacter</Link>
              </div>
              {reviewing === b.id && <ReviewForm bookingId={b.id} onDone={() => { setReviewing(undefined); bookings.reload(); }} />}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">Mes devis</h2>
        {quotes.data?.length === 0 && <p className="card text-slate-600">Aucune demande de devis.</p>}
        <ul className="space-y-3">
          {quotes.data?.map((q) => (
            <li key={q.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/produits/${q.product.id}`} className="font-semibold hover:underline">{q.product.title}</Link>
                  <p className="text-sm text-slate-600">{q.product.shop.name} · du {dateFr(q.startDate)} au {dateFr(q.endDate)} · ×{q.quantity}</p>
                  <p className="mt-1 text-sm italic text-slate-600">« {q.message} »</p>
                </div>
                <Badge map={QUOTE_STATUS} value={q.status} />
              </div>
              {q.priceCents != null && (
                <div className="mt-3 rounded-lg bg-brand-50 p-3">
                  <p className="font-semibold">Proposition du loueur : {euros(q.priceCents)}</p>
                  {q.renterMessage && <p className="text-sm text-slate-700">{q.renterMessage}</p>}
                </div>
              )}
              {q.status === 'PROPOSED' && (
                <div className="mt-3 flex gap-2">
                  <button className="btn-primary" disabled={action.busy} onClick={() => action.run(() => api(`/quotes/${q.id}/accept`, { method: 'POST' }))}>Accepter le devis</button>
                  <button className="btn-danger" disabled={action.busy} onClick={() => action.run(() => api(`/quotes/${q.id}/decline`, { method: 'POST' }))}>Refuser</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function Page() {
  return (
    <RequireAuth>
      {() => (
        <Suspense>
          <Account />
        </Suspense>
      )}
    </RequireAuth>
  );
}
