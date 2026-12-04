// Trips: purchases made on a trip are logged with purchase.tripId and kept out of the regular Spends view while the
// trip is open. Ending the trip merges them in: the trip name goes into each purchase's notes and the purchases
// count as regular spends from then on. Card bills always include them. Pure functions only.

import { scanForSensitiveData } from './sensitive.js';

const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

/** Validates a trip: { name, startDate, endDate?, budgetPaise?, status: active|merged }. */
export function validateTrip(d, existing = null, now = Date.now()) {
  const errors = {};
  const t = {
    name: String(d.name || '').trim().replace(/\s+/g, ' '),
    startDate: String(d.startDate || '').trim(),
    endDate: String(d.endDate || '').trim(),
    budgetPaise: d.budgetPaise ?? null,
    status: d.status === 'merged' ? 'merged' : 'active',
    mergedAt: d.mergedAt || null,
  };
  if (!t.name) errors.name = 'Give the trip a name, for example "Goa Dec 2026".';
  if (t.name.length > 40) errors.name = 'Keep the name under 40 characters.';
  if (!isDate(t.startDate)) errors.startDate = 'Pick the start date.';
  if (t.endDate && !isDate(t.endDate)) errors.endDate = 'Use a valid date.';
  else if (t.endDate && isDate(t.startDate) && t.endDate < t.startDate) errors.endDate = 'The end date is before the start date.';
  if (t.budgetPaise !== null && !(Number.isInteger(t.budgetPaise) && t.budgetPaise > 0)) errors.budgetPaise = 'Enter the budget in rupees, or leave it blank.';
  const s = scanForSensitiveData({ name: t.name });
  if (s) errors[s.path] = `Not saved: ${s.reason}.`;
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, trip: { ...t, id: existing?.id || d.id, createdAt: existing?.createdAt || d.createdAt || now, updatedAt: now } };
}

/** "Goa Dec 2026" added to the front of the notes (once). */
export function withTripNote(notes, tripName) {
  const n = String(notes || '').trim();
  if (n === tripName || n.startsWith(tripName + ' · ')) return n;
  return n ? `${tripName} · ${n}` : tripName;
}

/**
 * Month documents changed by merging a trip: every purchase of the trip gets the trip name in its notes.
 * The purchases keep their tripId so the trip can still be looked up later. Returns only the changed months.
 */
export function mergeTripMonths(months, trip, now = Date.now()) {
  const out = [];
  for (const m of months) {
    let changed = false;
    const purchases = (m.purchases || []).map((p) => {
      if (p.tripId !== trip.id) return p;
      changed = true;
      return { ...p, notes: withTripNote(p.notes, trip.name), updatedAt: now };
    });
    if (changed) out.push({ ...m, purchases, updatedAt: now });
  }
  return out;
}

/** True when a purchase belongs to a trip that is still open (kept out of regular Spends). */
export function inOpenTrip(p, trips) {
  return !!p.tripId && trips.some((t) => t.id === p.tripId && t.status === 'active');
}
