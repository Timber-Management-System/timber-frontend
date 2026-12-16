# FR-06 / FR-07: proposed API contract

**Status: implemented by the backend** (`licence/fr06_quota_tracking`, `licence/fr07_expiry_alerts`). Differences from
the first proposal: lists are paged (`{ items, page, pageSize, totalItems }`, read with `api.list`), and the figures of a
quota error are in `details` (`{ code, message, details: { availableM3, requestedM3 } }`).
`docs/api/README.md` says no contract is published, so the frontend invented no calls beyond this
list. Backend team: confirm or change the paths. The frontend keeps every path in one place
(`api/quota.api.ts` and `api/expiry.api.ts`), so changing them is a one-line edit.
Dates are `YYYY-MM-DD` in `Asia/Colombo`; timestamps are ISO 8601; volumes are m3 with 3 decimals.
The logged-in user always comes from the session cookie, never from the request body.

## FR-06 Quota tracking

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/licence-permit/quota/permits` | Permits with `allocatedM3`, `usedM3`, `status`, `validFrom`, `validUntil`, `version` |
| GET | `/licence-permit/quota/permits/{id}/felling-entries` | Entries (APPROVED and BLOCKED) of one permit, newest first |
| POST | `/licence-permit/quota/felling-entries` | Record an entry. Header `Idempotency-Key` required |

POST body: `{ permitId, fellingDate, species, logCount, volumeM3, expectedPermitVersion }`.
Success `201`: `{ entry, permit }` (the permit with its NEW `usedM3` and `version`).
Failure body: `{ code, message, availableM3?, requestedM3? }`, HTTP 409 or 422, `code` one of
`QUOTA_EXCEEDED`, `QUOTA_EXHAUSTED`, `QUOTA_CHANGED`, `PERMIT_NOT_ACTIVE`, `DOCUMENT_EXPIRED`, `INVALID_INPUT`.

### Backend responsibilities (the frontend check is only a courtesy)
1. One database transaction: lock the permit row (`SELECT ... FOR UPDATE` or optimistic `version`),
   re-check quota, insert the entry, increase `usedM3`, bump `version`, write the audit log. All or nothing.
2. Reject when `volumeM3 > allocatedM3 - usedM3` (BR-01). Log a BLOCKED entry for the attempt (it never counts as used).
3. Honour `Idempotency-Key`: the same key returns the first result and saves nothing.
4. Refuse inactive permits and felling dates outside `validFrom..validUntil` (BR-06).
5. Never delete or edit entries (BR-09). Corrections are quota amendments (FR-05) or logged adjustments.
6. Suggested constraints: `used_m3 <= allocated_m3`, `used_m3 = SUM(approved entries)`.

The reference implementation of steps 1 to 4 is `fr-06-quota-tracking/utils/quota-server.ts`
with its tests in `__tests__/quota-server.test.ts`.

## FR-07 Expiry alerts

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/licence-permit/expiry/documents` | Licences and permits: `reference`, `kind`, `holder`, `issuedOn`, `expiresOn`, `status` |
| GET | `/licence-permit/expiry/alerts` | ALL alerts ever generated (open and acknowledged), newest first |
| POST | `/licence-permit/expiry/alerts/{id}/acknowledge` | Acknowledge; returns the stored alert. Idempotent |

Alert: `{ id, documentId, documentRef, documentKind, holder, expiresOn, threshold (30|14|7|"EXPIRED"), severity,
generatedAt, daysRemainingAtGeneration, notificationStatus (SENT|PENDING|FAILED), acknowledgedAt, acknowledgedBy }`.

### Backend responsibilities
1. A scheduled job (daily, early morning `Asia/Colombo`) checks every ACTIVE licence and permit.
   The frontend runs no timers and generates no alerts.
2. `days = expiresOn - today` in Colombo calendar days. Valid THROUGH the expiry date; EXPIRED when `days < 0`.
3. Band: `<=7` -> 7, `<=14` -> 14, `<=30` -> 30, `<0` -> EXPIRED. One alert per document, per expiry date, per band.
   A missed run does not back-fill older bands.
4. No duplicates: unique constraint on `(document_id, expires_on, threshold)`; the job is safe to re-run.
5. Alerts are never deleted. Renewal (new `expiresOn`) starts a new cycle; old alerts stay as history.
6. Acknowledgement is stored (`acknowledgedAt`, `acknowledgedBy`), shared by all users, and survives reloads.
7. Create the FR-56 in-app notification (bell) from the same event. Record delivery in `notificationStatus`.
8. Permissions: reading needs `licences-permits` R; acknowledging needs `licences-permits` U.

The reference implementation is `fr-07-expiry-alerts/utils/alert-server.ts` with `__tests__/alert-server.test.ts`.
