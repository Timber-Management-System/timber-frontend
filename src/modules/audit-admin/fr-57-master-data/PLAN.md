# FR-57 Master data: build plan (phase by phase)

Branch: `feature/fr-57-master-data` · Code: `src/modules/audit-admin/fr-57-master-data` · Routes: `/audit-admin/master-data/…`
Start every phase from the FR template (`docs/templates/fr-module/`): list page, popups, form steps, mock data.
One phase = one pull request (`feat(fr-57): phase 2 protected species and grade rules`).

Master data is the shared lists the rest of the app reads: species, grades, units, storage locations, products and
sizes, reason codes, tax rates and the volume method. **Other modules never write these lists**; they read them through
this module's public exports (`index.ts`).

## Related requirements

| Kind | Requirement                                                                       | How it touches FR-57                                                                                    |
| ---- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| FR   | FR-13 Protected species                                                           | The protected species register (S-22.3) feeds the BR-02 check                                           |
| FR   | FR-26 Production output, FR-37 Pricing                                            | Products and standard sizes (S-22.5)                                                                    |
| FR   | FR-28 Quality grading                                                             | Grade rules (S-12.7, S-22.4)                                                                            |
| FR   | FR-30 Stock by location                                                           | Storage locations (S-12.9, S-18.22)                                                                     |
| FR   | FR-39 Invoicing and payments                                                      | Tax rates (S-12.10)                                                                                     |
| FR   | FR-48 Accounting export, FR-49 Profitability, FR-51 Felling and production report | Account mapping (S-27.3), export template (S-27.8), margin target (S-28.7), calculation method (S-26.7) |
| FR   | FR-01 / FR-02 Access                                                              | Admin only to change; other roles read                                                                  |
| FR   | FR-03 Audit log                                                                   | Every change is logged: who, when, old and new value                                                    |
| FR   | FR-56 Notifications                                                               | Changes that need approval notify the approver; reason lists are used by notification rules             |
| WR   | WR-08 Languages                                                                   | Species and grade names can be shown in English, Sinhala and Tamil                                      |
| WR   | WR-01 Responsive                                                                  | Lists and popups work on a phone                                                                        |
| WR   | WR-02 Dashboards                                                                  | Administrator dashboard (S-17.2) links to master data                                                   |
| WR   | WR-03 Search                                                                      | Master data is searchable from the top bar                                                              |
| BR   | BR-13 Volume method                                                               | One method (Smalian or Huber), set here (S-12.4)                                                        |
| BR   | BR-14 Yield and wastage                                                           | Yield % + wastage % = 100%, same unit and basis                                                         |
| BR   | BR-15 Bark basis                                                                  | Every volume says under-bark or over-bark; same basis in and out                                        |
| BR   | BR-02 Protected species                                                           | A protected species can never be picked for felling                                                     |
| BR   | BR-09 No delete, adjust only                                                      | Nothing is deleted: items in use are **deactivated** (S-22.9), never removed                            |
| BR   | BR-07 Approvals                                                                   | Changes to sensitive lists (tax, grade rules, volume method) need approval (S-22.8)                     |
| BR   | BR-10, BR-11                                                                      | Entry deadline days and transport tolerance % are settings kept here                                    |
| NFR  | Accessibility, responsive, languages, security, audit, performance                | See the checklist below                                                                                 |

## Phases

### Phase 1: hub, species and deactivate (S-12.3, S-22.1, S-22.2, S-18.21, S-22.9)

**Status: built.** Check against Figma: S-22.1 hub and S-22.2 species detail were built from the wireframes. The species list (S-12.3), Add species (S-18.21) and Deactivate (S-22.9) were **not read from Figma** (tool limit reached); they follow the FR template and must be compared with those screens before this phase is merged.

Still open: the Grades & prices, Used in and History tabs of the species page are disabled, and its "Used in" numbers are sample data in mock mode.

- Master data hub: a card per list with counts, links to each list.
- Species list with search and filters, **Add species** popup, species detail, edit.
- **Deactivate species in use** popup shows where it is used and needs a reason (BR-09: no Delete anywhere).
- `api/` with mock data and `index.ts` exports (`listSpecies`, `getSpecies`) for other modules.
- Done when: an admin adds, edits and deactivates a species; a Field Team user can read but not change it.

### Phase 2: protected species and grade rules (S-22.3, S-12.7, S-22.4)

- Protected species register (FR-13): flag species, legal basis, who flagged and when.
- BR-02 rule function in `src/business-rules/br-02-protected-species` reading this register; FR-12 already blocks Ebony with its own list, so connect it here later (with the FR-12 owner).
- Grade rules (FR-28): grade names, criteria, order.

**Status: built** (grades, grade rules with approval, protected species register and refused attempts). Quality
inspection (FR-28) still offers only A, B, C and Reject.

### Phase 3: units, products and sizes, locations, reason codes (S-12.8, S-22.5, S-12.9, S-18.22, S-22.6)

- Units of measure, products and standard sizes, storage locations (FR-30 reads these), reason codes and lists
  (used by adjustments, rejections and write-offs).

**Status: built.** Storage locations use FR-30's endpoints, with a QR label download; the S-12.9 yard layout map is
not built (no location has a position). Units, standard sizes and reason codes are stored and managed here, but other
screens do not read them yet, so the "needs approval" and "needs photo" flags are not applied. The sizes, reasons and
units in the sample data are examples to replace with the company's own.

### Phase 4: volume and calculation settings (S-12.4, S-26.7)

- Volume method (BR-13), bark basis (BR-15), yield and wastage rules (BR-14), entry deadline (BR-10), tolerance (BR-11).
- Pure rule functions in `src/business-rules/br-13…15` that return `pass()` / `fail()` and are used by every module doing volume maths.
- Read-only "Calculation method" popup (S-26.7) for other screens.
- Changing the volume method needs approval and shows what it affects.

**Status: built** (S-12.4, and S-26.7 opened from the FR-51 report). The method is locked once logs exist; there is no
separate approval step for it. Entry deadline (BR-10) and transport tolerance (BR-11) are not settings on this screen.

### Phase 5: tax rates, account mapping, export template, margin target (S-12.10, S-27.3, S-27.8, S-28.7)

- Tax rates with effective dates (FR-39). Account mapping and export template (FR-48). Margin target (FR-49).
- Past rates are kept; a new rate starts on a date (nothing is overwritten).

**Status: tax rates and margin targets built.** Tax rates need a second person (BR-07) and invoices use the approved
VAT rate. Margin targets (S-28.7) live in FR-49 and open from the Profitability page. Account mapping already exists in
FR-48; the export template (S-27.8) is not built.

### Phase 6: import, changes and approvals (S-22.7, S-22.8)

- Import master data from CSV with a preview and error list before saving.
- Changes and approvals queue (BR-07): who requested what, approve or reject with a reason; all logged for FR-03.
- Final hook-ups: search (WR-03), dashboard links (WR-02), connect other modules to the public exports, swap mock data for the backend.

**Status: import and changes built.** The import takes CSV (Excel: "Save as CSV"), only adds species, and never changes
an existing one. The change history is read from the audit log. The search and dashboard links are not done.

## Non-functional checklist (every phase)

Confirm this list against the proposal's non-functional section (the proposal PDF was not available when this plan was written).

- **Accessibility:** WCAG AA, visible focus, keyboard reachable, error messages announced.
- **Responsive:** works from phone width (WR-01); wide tables scroll inside their own box.
- **Languages:** every text through `t()`; add keys to `en.json`, and `si.json` / `ta.json` when known.
- **Security:** `usePermission('users-settings', 'C' | 'U' | 'A')` hides what the role can't use; the backend checks too; no secrets in code or browser storage.
- **Audit:** every create, change and deactivate has a reason where needed and is logged (FR-03).
- **No delete (BR-09):** no Delete button; deactivate or correct with a logged reason.
- **Performance:** create, edit and approve in popups, so the list never reloads; lists page or filter at 10+ rows.
- **Quality:** `npm run lint`, `typecheck`, `build` pass; browser-check the flows; mock data until the backend contract (`docs/api/`) exists, endpoints marked TODO.
