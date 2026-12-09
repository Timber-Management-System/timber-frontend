# UX guidelines: one way of working on every screen

TimberTrack is used by people with very different jobs: field teams on a phone in the forest, yard
and sawmill staff, sales and accounts staff in the office, managers and outside auditors. Many work
in Sinhala or Tamil. When every module looks and behaves the same, people learn the system once.
When each developer invents their own layout, users have to relearn it on every screen, and that is
where mistakes come from.

This page says **how a screen should behave**. `docs/design-system.md` says **which component to
use**. Read both before building or reviewing a screen.

Working examples:

| Pattern                  | Where to look                                                          |
| ------------------------ | ---------------------------------------------------------------------- |
| Register with approvals  | `sales/fr-40-credit-control`                                           |
| Workflow case with steps | `sales/fr-41-returns-complaints`                                       |
| Report                   | `reports/fr-50-permit-utilization`, `reports/fr-51-felling-production` |
| Private data             | `finance/fr-47-wages`                                                  |
| Customer-facing wording  | `sales/fr-42-customer-portal`                                          |

---

## 1. Every page answers one question

The description under the title says what the page is for, in the words a worker would use:

- ✅ "How much of each felling permit's quota is used, and which licences and permits expire soon."
- ❌ "FR-50 permit utilisation report module."

Report cards in the Reports hub use the same idea ("What did we sell, who owes us money, and how
overdue is it?").

## 2. Page anatomy (same order everywhere)

```
PageHeader       breadcrumb (Module / Page) · title · one-sentence description · actions (right)
Notices          Callouts: read-only explanation, success / error after an action (aria-live)
StatTiles        up to 4 numbers, each with a hint line; a tile may jump to the filtered view
Attention        ONE callout that names what needs action now ("Needs action (2): FP-2026-005…")
Tabs             only when the page has really different views
FilterBar        search + filters + "Showing x of y" + Clear filters
DataTable        the list
Rule note        a short paragraph at the bottom: which business rules apply, in plain words
```

- **One primary (amber) button per page**, top right, for the main thing people come to do.
  Secondary actions use `secondary`. Cancel / Back use `ghost`.
- Breadcrumb: module, then page. Link the module only when a real hub page exists (e.g. `/reports`).
- Do not write page-level CSS for headers, padding or titles. Use `PageBody` and `PageHeader`.
  The old FR-54 page had its own header and table styles, and it looked different from everything else.

## 3. Tables people can act on

- **Most urgent first.** Default sort = what needs attention: overdue, lowest margin, runs out first.
- **First column = what the row is:** name or reference (mono for IDs like `LOG-2026-00105`) plus a
  sub-line with the context (site, customer, date).
- **Status = Badge + a sub-line that explains it:** "Runs out before expiry" plus "At this rate the
  quota runs out around 12/01, 19 days before the permit expires."
- For workflows, add a **"Next step"** column ("Waiting for inspection", "Ready to approve") so
  people don't have to open the record to know what to do.
- Tint rows that need action: `rowWarn` (amber) and `rowCrit` (red).
- Approvals that are one click belong **in the row** (Approve / Reject), not three clicks deep.
- No clipped columns at 1280 px. If the table is too wide, shorten headers or move detail into
  sub-lines before adding horizontal scroll. Long rule messages go in the attention callout, not in a cell.
- Numbers are right-aligned and carry their unit (`12.4 m³`, `LKR 16,700.00`).

## 4. Status words and colours

Use the same word for the same state in every module, and never colour alone (the text says it too).

| Tone           | Means                          | Words to use                                                |
| -------------- | ------------------------------ | ----------------------------------------------------------- |
| `ok` (green)   | Done / fine                    | Approved, Paid, Delivered, Reconciled, On target, Counted   |
| `warn` (amber) | Needs someone's attention soon | Waiting for approval, Due soon, Below target, Investigation |
| `crit` (red)   | Blocked or wrong now           | Overdue, Over quota, Failed, Expired, Well below target     |
| `neutral`      | Not active                     | Draft, Paused, Closed, Revoked, In transit                  |

## 5. Roles: hide, explain, enforce

- Hide buttons the role cannot use (`usePermission`). Don't show a button that only fails.
- When a whole page is read-only for a role, say so in an info `Callout` and say **who** can make the
  change ("Ask a manager, the accountant or the compliance officer…").
- Private data (wages, margins) shows an `EmptyState` saying why it is private and who to ask, not
  an empty table.
- **Four-eyes (BR-07):** the person who entered or last changed a record never sees an active Approve
  button for it. Bulk approve skips their own records and the count says so.
- The backend enforces all of this too. The UI only keeps people from hitting walls.

## 6. Forms and dialogs

- `Dialog` with `eyebrow` = module name, title = verb + object ("Correct wage record"), and a
  one-sentence description of what will happen.
- Cancel on the left (`footerStart`), primary on the right (`footer`).
- Show results **while typing**: totals (gross / net pay), "Next run: 14/12/2026 07:00", remaining quota.
- Validation messages say how to fix the problem: "Give a reason of at least 10 characters."
  Avoid messages that only say what is wrong, such as "Invalid input."
- Corrections are adjustments with a reason (BR-09). Keep the old and new values and show the history.
- Business-rule failures use the rule's own message (`t(result.messageKey, result.params)`). Translate
  codes inside parameters first (show "over-bark", not `OVER_BARK`).

## 7. Words (WR-08)

- Every string goes through `t()`, including table headers, CSV headings and error messages.
- Plain words, sentence case. Write for the yard worker, not for the developer.
- **The i18n layer has no plural forms.** Write counts so they read correctly for 1 and for many:
  "Invoice lines: 3", "Needs action (1): …". Not "1 invoice lines".
- Dates via `formatDate` (dd/MM/yyyy in English). Money via `formatLkr`. Volumes with `m³`.
- Add every new key to `en.json`. Add `si.json` / `ta.json` when the translation is known.

## 8. Empty, loading and error states

- Loading: `t('common.loading')`. Load failure: `Callout tone="crit"` with `common.loadError`.
- Empty list: `EmptyState` with a title, the reason and the next step ("Pick a longer period").
- After an action: a success `Callout` naming the record ("Wage record for Sunil Perera saved. It now
  needs approval.").

## 9. Mobile (WR-01)

- Check every page at **390 px**.
- Grids use `minmax(0, 1fr)` so long words can't push the page wider. Tiles become 2 columns.
- Tables scroll inside their card. The page itself never scrolls sideways.
- Flows and chains (trace chain, felling → sawn → output) stack vertically, with ↓ instead of →.

## 10. Printing and exports

- Documents people hand over (invoice, credit note, statement, audit pack) use `PrintSheet` +
  `PrintButton` (WR-07). "Save as PDF" is the browser's print option.
- Report data exports and schedules go through FR-55 (Reports hub → Export / Schedule). Don't build a
  separate export button per module.

## 11. Review checklist

- [ ] Page follows the anatomy in section 2; one primary button.
- [ ] Description says what question the page answers.
- [ ] Most urgent rows first; status has a Badge plus an explanation.
- [ ] Buttons hidden for roles that can't use them; read-only roles get an explanation.
- [ ] No hard-coded strings; counts read correctly for 1; dates and money use the formatters.
- [ ] Business rules shown in their own words, plus a rule note at the bottom.
- [ ] No hex colours; tokens only.
- [ ] Checked at 1280 px and 390 px; nothing clipped.

---

## 12. Inconsistencies found (December 2026 review)

| Area                       | What users see today                                                                                                           | Suggested fix                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| FR-04, FR-06, FR-27, FR-53 | Some text is hard-coded in English, so it doesn't change with the language switch                                              | Move strings to `en.json` (and `si` / `ta`)                               |
| Older modules              | Own header, padding and table styles, so pages look slightly different                                                         | Use `PageBody`, `PageHeader`, `DataTable`, `FilterBar`                    |
| Mock data                  | FR-06 and FR-07 disagree about permit FP-2026-002 (expiry date, felling entries). Ledger seed names don't match the demo users | Align the seeds so demos tell one story                                   |
| FR-26 production output    | `tempCalc` works out yield itself                                                                                              | Use BR-14 `yieldAndWastage` so yield and wastage always add up to 100 %   |
| Period pickers             | FR-49 and FR-51 each have their own "This month / Last 3 months / This year"                                                   | Move to a shared `PeriodSelect` in `src/shared/components/ui`             |
| i18n                       | No plural support                                                                                                              | Keep the "Label: count" wording (section 7), or add plural rules to WR-08 |
| WR-01, WR-03, WR-04, WR-05 | WR-01 has no responsive checks; WR-03 global search is a placeholder; WR-04 and WR-05 are empty                                | Plan them as their own tasks                                              |
| Sinhala / Tamil            | New namespaces (wages, profit, permitReport, fellingReport, traceAudit, exports, …) are English only                           | Add translations; English is the fallback until then                      |
