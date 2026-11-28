import assert from 'node:assert/strict';
import { test } from 'node:test';
import { availableQuantity, commissionCents, computeTotal, overlaps, rentalDays, toDate } from '../src/pricing.ts';

const d = toDate;

test('durée inclusive', () => {
  assert.equal(rentalDays(d('2026-06-10'), d('2026-06-10')), 1);
  assert.equal(rentalDays(d('2026-06-10'), d('2026-06-12')), 3);
});

test('chevauchement de périodes (bornes incluses)', () => {
  assert.ok(overlaps(d('2026-06-10'), d('2026-06-12'), d('2026-06-12'), d('2026-06-15')));
  assert.ok(!overlaps(d('2026-06-10'), d('2026-06-11'), d('2026-06-12'), d('2026-06-15')));
});

test('prix total = jour × durée × quantité + options', () => {
  const p = { pricePerDayCents: 5000, deliveryPriceCents: 3000, installationPriceCents: 2000 };
  assert.equal(computeTotal(p, 2, 3, false, false), 30000);
  assert.equal(computeTotal(p, 2, 3, true, true), 35000);
});

test('commission arrondie au centime', () => {
  assert.equal(commissionCents(35000, 15), 5250);
  assert.equal(commissionCents(999, 15), 150);
  assert.equal(commissionCents(1000, 0), 0);
});

test('stock disponible', () => {
  const held = [
    { startDate: d('2026-06-10'), endDate: d('2026-06-11'), quantity: 2 },
    { startDate: d('2026-06-20'), endDate: d('2026-06-21'), quantity: 1 },
  ];
  assert.equal(availableQuantity(3, held, d('2026-06-11'), d('2026-06-12')), 1);
  assert.equal(availableQuantity(3, held, d('2026-06-13'), d('2026-06-15')), 3);
  assert.equal(availableQuantity(2, held, d('2026-06-01'), d('2026-06-30')), 0);
});
