# FR-25 — frontend API integration (Phase 1)

Backend branch: `feature/fr-25-processing-orders` (Phase 1, commit 23f261c as reported).
Suggested frontend branch: `feature/fr-25-api-integration`.

This patch was prepared against the supplied FR-25 frontend module (18 December 2026) and the Phase 1 backend DTOs and controller. It adds a live workflow without replacing the existing demonstration UI or editing any shared, FR-24, FR-26 or FR-27 files.

## Install

1. In the **frontend** repo, ensure the working tree is clean. Switch to main, pull latest main, create the suggested integration branch. If it already exists, switch to it instead.
2. Extract the zip into the frontend repo root, retaining paths. The only existing file replaced is `src/modules/sawmill/fr-25-processing-orders/index.ts`; compare its exports if main has changed since the supplied archive. All other delivered files are new.
3. If dependencies changed, run `npm ci`.
4. Run `node --test src/modules/sawmill/fr-25-processing-orders/__tests__/liveProcessingApi.test.ts`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` before pushing.

The 11 focused adapter tests passed using Node 24 without external packages. The full Next.js build/lint/typecheck and the browser-to-Spring Boot workflow have not been run in the preparation environment (no project dependencies or running backend available). Run them locally.

## Modes

- The existing shared `NEXT_PUBLIC_USE_MOCK_API` switch selects the wrapper's demo or live implementation.
- In mock mode the original Processing.tsx and keys/helpers remain untouched.
- In live mode FR-25 reads and writes real records using only the shared api-client. No localStorage order data is used, no demo reset button is shown and API errors are not silently replaced by mock data.
- The original synchronous mock exports remain available for dependent FR-26/FR-27 screens; they are not live integration endpoints. Those screens are outside this patch.

## Phase 1 endpoints

All paths use the shared /api/v1 prefix. FR-25 base is /sawmill/processing-orders.

| UI | Endpoint |
| --- | --- |
| Dashboard | GET /, GET /{id}/inputs (active child totals) |
| Draft details/review | GET /{id}, /{id}/inputs, /{id}/planned-outputs |
| Create draft | POST / |
| Edit header or save current step | PUT /{id} (order version) |
| Check/add log | GET /available-logs/{logId}, POST /{id}/inputs (logId only) |
| Remove input | POST /{id}/inputs/{inputId}/void (input version) |
| Add plan | POST /{id}/planned-outputs |
| Edit plan | PUT /{id}/planned-outputs/{outputId} (plan version) |
| Remove plan | POST /{id}/planned-outputs/{outputId}/void (plan version) |
| Cancel draft | POST /{id}/cancel (order version + mandatory reason, APPROVE permission) |
| Release (reserve logs) | POST /{id}/release (order version, APPROVE) |
| Start (issue logs) | POST /{id}/start (order version, UPDATE) |
| Complete | POST /{id}/complete (order version, UPDATE; needs a saved FR-26 output) |
| Cancel released, not started | POST /{id}/cancel (frees the reservations) |

Reference reads: /auth/me, /inventory/stock-by-location/locations, /felling/logs, and /users (the existing FR-02 frontend path). The latter directory is optional: if unavailable/restricted, the real current account and existing assignment are offered, not fake operators. The backend has not implemented operator role eligibility checks yet. Only active MILL locations are offered, alongside existing assignments. The received-log list is only a list of candidates; the FR-25 availability endpoint and POST validate actual stock.

The adapter uses database numeric IDs, the server-issued order number, uppercase statuses, and versions from the actual header/child rows. The existing dimensions UI is in millimetres; the API receives lengthM in metres, widthMm and thicknessMm in millimetres. The displayed calculation is an estimate; stored output volume is always read from the backend. Bulk/by-products supply their planned volume explicitly. The adapter uses the shared list helper's paging limits and limits dashboard child requests to six at a time.

A successful mutation is followed by a fresh header/children read. An uncertain response or stale version pauses writes until reloaded. If a create response is lost, return to the dashboard and inspect for the created draft rather than automatically posting again.

## Browser test (development only)

- Keep the FR-25 Phase 1 backend branch running on port 8080 with its migrations applied in the compatible local development database. Do not reset shared data or delete database volumes.
- In the frontend local environment set `NEXT_PUBLIC_USE_MOCK_API=false` and use the existing backend proxy (`BACKEND_URL=http://localhost:8080`; relative default `/api/v1`). Restart Next.js after changing environment variables.
- Sign in. If the shared dashboard/sidebar remains broken, try `http://localhost:3000/sawmill/processing-orders` directly while authenticated. No auth or routing bypass is added by this patch.
- Create a draft with a real mill (e.g. MILL-01) and a real operator; save, refresh and reopen from the dashboard. The server supplies the PRC order number.
- Select a previously received and in-stock log. If the DB has no such logs, the empty candidate list/rejection is correct until FR-24/stock posting is ready. Reuse the existing isolated development test fixture if it is still present. Never fabricate stock in a shared system.
- With a 0.251 m³ input, plan 20 planks, grade A, length 2400 mm, width 150 mm, thickness 25 mm; the backend returns 0.180 m³. Edit, reopen, and check the latest values.
- Try removing the input while the plan exists: backend rejects if remaining volume is insufficient. Remove the plan first, then remove the input. Cancel the draft with a reason and verify it is read-only after refresh.
- Confirm the release control is disabled and no POST to release/start/complete is generated. Verify switching back to mock mode restores the original demo workflow.

## Deferred work

Release, start, completion, actual production output, and cancellation of released orders are not implemented in the Phase 1 backend. Their UI actions are disabled, not simulated. Draft selection never allocates/reserves stock. FR-26 actual output, and FR-29/FR-31 stock posting remain separate requirements. Full normal-operator permission testing is still needed: the reference endpoints use other permission areas and may require an agreed production-scoped read contract.
