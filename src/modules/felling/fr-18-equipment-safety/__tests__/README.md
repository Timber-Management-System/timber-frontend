# FR-18 tests

Run `npm test` (Node's built-in runner). `permissions.test.ts` covers the access rules. The rest of the logic is
also kept in pure functions, so these are the next candidates:

| File                                | What to unit-test                                                           |
| ----------------------------------- | --------------------------------------------------------------------------- |
| `permissions/fr18-permissions.ts`   | Access × status → allowed actions; incident transitions (tested)            |
| `schemas/equipment-usage.schema.ts` | Every validation rule                                                       |
| `schemas/labour-record.schema.ts`   | Every validation rule; absent/leave clears times and overtime               |
| `schemas/safety-incident.schema.ts` | Every validation rule; status-change note required                          |
| `utils/filter-*.ts`                 | Search, each filter, date range, sort order, summary totals (void excluded) |
| `utils/time.ts`                     | `hoursBetween` (end ≤ start → null, rounding to 0.25 h)                     |

## Manual checks: Labour records

Same popups and approval workflow as Equipment usage (Draft → Submitted → Approved / Void, Return for correction).

- **New labour record** → Save → _Draft_. **Edit** → Update keeps the status. Admin only sees **View → Close**.
- Attendance _Absent_ or _Leave_ hides the time and overtime fields; the record saves with 0 hours.
- _Present_ / _Half day_: start and end are required, end must be after start, the shift is at most 16 h,
  and overtime is 0–12 h. Hours update live.
- A future date is rejected. The employee number is optional (casual workers).
- Summary: distinct workers present, hours, overtime (void records excluded), and the count awaiting approval.
- Filters: status, role, attendance, site, date range. Search covers reference, worker, employee number,
  work order, site and task.

## Manual checks: Safety incidents

| Sign in as                                      | Expected                                                                                                                                     |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Forestry supervisor, `asela@` (C R U A)         | **Report incident**. Edit while _Reported_ / _Under investigation_. **Update status** along the steps below, including **Closed** (needs A). |
| Field team, `kasun@` (C R U)                    | As above, but no **Closed** step.                                                                                                            |
| Admin, Management, Compliance, Yard manager (R) | Read-only banner; **View → Close** only.                                                                                                     |

1. Report incident → Save → _Reported_ (the date and time default to now; a future time today is rejected).
2. Update status → _Under investigation_ (note required) → _Action required_ (the note becomes the corrective
   action) or straight to _Resolved_ (the note becomes the resolution) → _Closed_ (final; shows a warning first).
3. Only the next allowed steps are offered. A closed incident has no Edit and no Update status.
4. The View popup shows What happened / People and equipment / Response, then the status timeline
   (who, when, note).
5. Validation: _Injury_ needs the people involved and at least 1 injured; _Equipment damage_ needs the equipment ID;
   the description and immediate action are always required.
6. There is no delete or void: incidents stay on record.
7. Summary: open incidents, open high/critical, people injured, near misses. Filters: status, type, severity, site,
   date range.

## Manual checks: Equipment usage

To try a role, sign in as one of the demo accounts in `src/shared/lib/mock/users.mock.ts` (password `Timber@123`).
What each user may do comes from their session's "trees-felling" permissions, not from the role name.

### Permissions (session permission matrix, "trees-felling")

| Sign in as                                      | Expected                                                                                                                      |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Forestry supervisor, `asela@` (C R U A)         | "New usage record" visible. Edit on Draft/Submitted. Submit on Draft. Approve / Return on Submitted. Void on Draft/Submitted. |
| Field team, `kasun@` (C R U)                    | As above, but no Approve / Return.                                                                                            |
| Admin, Management, Compliance, Yard manager (R) | Read-only banner. No "New" button, no Edit, no action buttons in the detail view.                                             |
| Transport, Sales, Accountant (–)                | The page is blocked by the route guard ("No access" if opened anyway); no records shown.                                      |

### Popups (all centred, same header / body / footer layout, dark background overlay)

| Popup            | Opened by                                                    | Buttons                                       | Expected                                                                                         |
| ---------------- | ------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| New usage record | "New usage record" (supervisor)                              | Cancel · **Save**                             | Empty form. Save validates, saves as _Draft_, closes the popup, and the new row is in the table. |
| View record      | "View" or the reference link (all roles that can read)       | Close (+ workflow actions for the supervisor) | Every field read-only, with history. Admin sees only **Close**.                                  |
| Edit record      | "Edit" in the table or in View (supervisor, Draft/Submitted) | Cancel · **Update**                           | Form pre-filled. Update keeps the status, closes the popup, and the row shows the new values.    |

- A failed save keeps the popup open and shows an error; nothing typed is lost.
- Cancel, Escape or the close button closes without saving (not while saving). A click on the overlay does not
  close the popup, so typed data is not lost (shared Dialog).

### Workflow

1. New record (the **New usage record** button top right of the page) → **Save** → row shows _Draft_.
2. Open it → **Submit for approval** → _Submitted_; the row gets the amber "needs action" edge.
3. **Return for correction** needs a reason → back to _Draft_, with the note shown in the detail and edit form.
4. Submit again → **Approve** → _Approved_. The record is locked: no Edit and no Void.
5. Void a Draft/Submitted record → the reason is required; the row shows _Void_; the record is never removed (BR-09).

### Four-eyes (BR-07)

1. Sign in as the forestry supervisor (`asela@`), add a record and submit it → no **Approve** / **Return**; the popup
   says someone else must approve it.
2. As the field team (`kasun@`), add and submit a record; sign in as `asela@` → **Approve** is there.
3. As `asela@`, edit a submitted record someone else entered → Approve disappears (they changed it last).
4. Safety incidents: the person who reported an incident cannot **Close** it once it is _Resolved_.

### Validation

- All required fields empty → an error on each field, and focus moves to the first one.
- A future date is rejected; end time ≤ start time → "End time must be after the start time".
- Fuel: negative, above 2000 or non-numeric → error. Empty is allowed.
- Condition = Breakdown with empty notes → error.
- Picking a work order fills in the site (read-only). Hours update live from the start and end times.

### Search & filters

- Search matches reference, equipment ID, operator, work order and site name.
- Status / type / site / condition / date range combine (AND). The "Filters" button shows the active count.
- "From" after "To" → error under "To". "Clear filters" resets everything.
- Summary cards follow the filtered list; void records add nothing to hours or fuel.

### Responsive / accessibility

- Desktop: popups are 720px wide (confirmations 460px). Tablet (≤ 1024px): they fit the width with a margin.
- Phone (≤ 760px): popups stay centred with a 12px margin, the body scrolls while the header and footer stay put,
  the form is a single column, and the footer buttons stack full width (44px tall). Table rows become cards.
- Tabs: arrow keys, Home and End move between tabs; `?tab=` in the URL survives a reload.
- Dialogs: Escape and a backdrop click close them (not while saving); focus returns to the button that opened them.
