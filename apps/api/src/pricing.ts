// Logique pure (prix, disponibilité, commission) — testée dans test/pricing.test.ts.
// Les dates sont des jours entiers, bornes incluses : du 10 au 11 = 2 jours.

const DAY = 86_400_000;

/** Statuts de réservation qui immobilisent du stock. */
export const HOLDING_STATUSES = ['ACCEPTED', 'PAID', 'COMPLETED'] as const;

export function toDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function rentalDays(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / DAY) + 1;
}

export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart <= bEnd && aEnd >= bStart;
}

export interface PriceInput {
  pricePerDayCents: number;
  deliveryPriceCents: number;
  installationPriceCents: number;
}

export function computeTotal(
  p: PriceInput,
  days: number,
  quantity: number,
  delivery: boolean,
  installation: boolean,
): number {
  return (
    p.pricePerDayCents * days * quantity +
    (delivery ? p.deliveryPriceCents : 0) +
    (installation ? p.installationPriceCents : 0)
  );
}

export function commissionCents(totalCents: number, percent: number): number {
  return Math.round((totalCents * percent) / 100);
}

export interface Held {
  startDate: Date;
  endDate: Date;
  quantity: number;
}

/** Quantité encore libre sur la période, en tenant compte des réservations qui se chevauchent. */
// shortcut: additionne toutes les réservations qui touchent la période (prudent : jamais de surbooking,
// mais peut sous-estimer le stock libre sur des périodes longues) ; passer à un calcul jour par jour si besoin.
export function availableQuantity(stock: number, held: Held[], start: Date, end: Date): number {
  const used = held
    .filter((b) => overlaps(start, end, b.startDate, b.endDate))
    .reduce((sum, b) => sum + b.quantity, 0);
  return Math.max(0, stock - used);
}
