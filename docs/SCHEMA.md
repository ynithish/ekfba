# Data schema (local IndexedDB `ekfba`, version 1)

Defined in `src/core/schema.js`. All records: `id` (UUID), `createdAt`, `updatedAt` (ISO), `version` (int, increments on edit).
Money fields end in `Paise` (integer). Dates are `YYYY-MM-DD`.

| Store | Purpose | Status |
|---|---|---|
| `cards` | Wallet cards (identity, fees, status) | ✅ Phase 1 |
| `settings` | key/value app settings (`lastBackupAt`, …) | ✅ Phase 1 |
| `outbox` | Local change log for future sync (never exported) | ✅ written, consumed in Phase 6 |
| `sources` | Official URL / document refs, fetched-at, content hash | Phase 2 |
| `ruleVersions` | Immutable versions of a card's rules | Phase 2 |
| `benefits` | Baseline earn rates, caps, exclusions, fees | Phase 2 |
| `offers` | Merchant/platform offers with validity and conditions | Phase 2 |
| `milestones` | Threshold rules: amount, period type, eligibility | Phase 5 |
| `transactionEvents` | Append-only purchase events (created/edited/cancelled/refunded) | Phase 4 |
| `assessments` | Per-transaction eligibility per milestone, with rule version | Phase 4–5 |
| `reminders` | Due reminders | Phase 5 |

## `cards` record
| Field | Type | Notes |
|---|---|---|
| bank, name | string | required |
| kind | `credit` \| `debit` | required |
| network | Visa, Mastercard, RuPay, American Express, Diners Club, Other | required |
| variant, tier | string | variant restrictions on offers match this |
| holder | `primary` \| `add-on` | |
| nickname, last4 | string | at least one required; last4 exactly 4 digits |
| joiningFeePaise, annualFeePaise | int \| null | |
| issueDate | date | drives membership-year / anniversary periods |
| statementDay | 1–31 \| null | drives statement-cycle periods |
| status | `active` \| `deactivated` \| `replaced` \| `archived` | never hard-deleted |
| replacedById | card id \| null | |
| sourceUrls | string[] | http(s) only |
| notes | string ≤ 2000 | scanned for sensitive data |
| lastVerifiedAt | ISO \| null | set when a rule pack is approved |

## Backup file
Plain: `{ format: "ekfba-backup", schemaVersion: 1, appVersion, exportedAt, stores: { <store>: [...] } }`
Encrypted: `{ format: "ekfba-encrypted", v: 1, kdf: {PBKDF2, SHA-256, iterations, salt}, cipher: {AES-GCM, iv}, data }`

## Claude page: vehicles (18 Oct 2026)
- Collection `vehicles/{id}`: `{ id, name, type: car|bike|scooter|other, notes, status: active|archived, createdAt, updatedAt }` (ms timestamps).
- Purchases gain optional `vehicleId` (string or null) linking a spend to a vehicle.

## Claude page: policies (19 Oct 2026)
- Collection `policies/{id}` (same shape as NLNLALD Policies): `{ id, insurer, type, people[], renewalDate, coverage, comments, documents[{kind,label,url}], vehicleId|null, createdAt, updatedAt }`. No policy numbers.

## Claude page: appliances and subscriptions (22 Oct 2026)
- Collection `appliances/{id}`: `{ id, name, type, group: appliance|device, brand, purchaseDate, warrantyUntil, amc: {provider, startDate, endDate, amountPaise, notes}|null, notes, status, createdAt, updatedAt }`.
- Purchases gain `applianceId` (string|null) and `subscription` (`{ every: 28d|monthly|56d|84d|quarterly|halfyearly|yearly }` or null). Next due = purchase date + period.

## Claude page: bill payments (29 Oct 2026)
- Collection `billPayments/{id}`: `{ id, cardId (credit card paid), date, amountPaise, fromCardId|null (debit card / bank transfer used), note, createdAt, updatedAt }`. Not purchases; never counted as spend.

## Claude page: loans (29 Oct 2026)
- Collection `loans/{id}`: `{ id, name, type: home|personal|hand|other, lender, principalPaise, startDate, annualRateBps|null, termMonths|null, emiPaise|null, openingPaise|null, openingDate, notes, status: active|closed, createdAt, updatedAt }`. No loan account numbers.
- Purchases gain `loanId` (string|null) for repayments.

## Claude page: family (30 Oct 2026)
- Collection `family/{id}`: `{ id, name, relation ('' or Self/Spouse/Son/Daughter/Father/Mother/Brother/Sister/Other), createdAt, updatedAt }`. Policies still store names in `people[]`.

## Claude page: RC/PUC and ID documents (30 Oct 2026)
- `vehicles/{id}` gains `rc: { number, validUntil, url } | null` and `puc: { lastDate, expiryDate, url } | null`.
- `family/{id}` gains `documents: [{ type, number, url, label }]` (owner-only page; numbers shown masked).

## Claude page: planned payments (2 Nov 2026)
- Collection `planned/{id}`: `{ id, name, dueDate, amountPaise|null, repeat: null|{every, count?, unit?}, notes, status: active|done, lastPaid, createdAt, updatedAt }`.
- `policies/{id}` gains optional `premiumPaise`.

## Claude page: vaccinations and payment types (6 Nov 2026)
- `family/{id}` gains `vaccinations: [{ name, dose, givenOn, nextDue, url, notes }]`.
- `planned/{id}` gains `kind` (Other | School fees | Tax | Medical | Vaccination | Rent / maintenance) and `memberId` (family member or null).
- Upcoming payments (month view) is built from: planned payments, family vaccinations (nextDue), subscriptions, loan EMIs (skipped once paid that month), insurance renewals (premium), AMC renewals, PUC expiries and credit card bills.

## Claude page: trips (4 Dec 2026)
- Collection `trips/{id}`: `{ id, name, startDate, endDate|null, budgetPaise|null, status: active|merged, mergedAt|null, createdAt, updatedAt }`. At most one active trip.
- Purchases gain optional `tripId`. While the trip is active its purchases are left out of regular Spends (card bills, subscriptions and upcoming payments still count them). Merging puts the trip name in front of each purchase's notes ("Goa trip · notes") and sets the trip to merged; `tripId` is kept.
