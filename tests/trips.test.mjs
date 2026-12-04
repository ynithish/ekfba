import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateTrip, withTripNote, mergeTripMonths, inOpenTrip } from '../src/core/trips.js';
import { validatePurchase } from '../src/core/purchases.js';

test('trip validation', () => {
  const r = validateTrip({ id: 't', name: ' Goa  Dec 2026 ', startDate: '2026-12-05', endDate: '2026-12-12', budgetPaise: 5000000 }, null, 1);
  assert.equal(r.ok, true);
  assert.equal(r.trip.name, 'Goa Dec 2026');
  assert.equal(r.trip.status, 'active');
  assert.ok(validateTrip({ name: 'X', startDate: '2026-12-05', endDate: '2026-12-01' }).errors.endDate);
  assert.ok(validateTrip({ name: '', startDate: 'x' }).errors.startDate);
});

test('merging a trip adds its name to notes and leaves other purchases alone', () => {
  assert.equal(withTripNote('', 'Goa'), 'Goa');
  assert.equal(withTripNote('lunch', 'Goa'), 'Goa · lunch');
  assert.equal(withTripNote('Goa · lunch', 'Goa'), 'Goa · lunch');
  const months = [
    { id: '2026-12', purchases: [{ id: 'a', tripId: 't', notes: '' }, { id: 'b', notes: 'x' }, { id: 'c', tripId: 't', notes: 'beach shack' }] },
    { id: '2026-11', purchases: [{ id: 'd', notes: '' }] },
  ];
  const out = mergeTripMonths(months, { id: 't', name: 'Goa' }, 9);
  assert.equal(out.length, 1);
  assert.deepEqual(out[0].purchases.map((p) => p.notes), ['Goa', 'x', 'Goa · beach shack']);
  assert.equal(out[0].purchases[0].tripId, 't');
  const trips = [{ id: 't', status: 'active' }, { id: 'old', status: 'merged' }];
  assert.equal(inOpenTrip({ tripId: 't' }, trips), true);
  assert.equal(inOpenTrip({ tripId: 'old' }, trips), false);
  assert.equal(inOpenTrip({}, trips), false);
  assert.equal(validatePurchase({ date: '2026-12-06', merchant: 'Shack', category: 'dining', amountPaise: 100, cardId: 'c', tripId: 't' }).purchase.tripId, 't');
});
