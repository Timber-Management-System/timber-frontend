# Design system: how to use it

Everything here follows the **confirmed** design: the Option B palette and navigation, and the Figma file `FZkul22RJVLOX665De4ZNa`. Use these building blocks instead of writing your own colours, buttons or menus.

## 1. Colours, fonts and shapes (tokens)

| File                               | What's in it                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------ |
| `src/styles/tokens/colors.css`     | Colours. Use the `--tt-*` names, which match the Figma "Timber Theme" variables.     |
| `src/styles/tokens/typography.css` | Fonts and text sizes (`--font-heading`, `--font-body`, `--font-mono`, `--text-sm` …) |
| `src/styles/tokens/shape.css`      | Corner radius and shadows (`--radius-control`, `--radius-card`, `--shadow-card` …)   |
| `src/styles/fonts.ts`              | Loads the fonts with `next/font`. Already wired into `src/app/layout.tsx`.           |

![TimberTrack colour palette with token names](assets/design-system/palette.svg)

```css
/* MyTable.module.css */
.header {
  background: var(--tt-surface-header);
  color: var(--tt-text-secondary);
}
.card {
  background: var(--tt-surface-card);
  border: 1px solid var(--tt-border-default);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}
.id {
  font-family: var(--font-mono);
} /* PER-010, LOG-001 */
```

Rules:

- Never write a hex value (`#2a6246`) in a component. If a colour is missing, ask an admin to add a token.
- Status colours come in pairs: `--ok-bg` + `--ok-fg`, `--warn-bg` + `--warn-fg`, `--crit-bg` + `--crit-fg`.
- Don't set Sinhala or Tamil fonts yourself. They switch automatically from `<html lang>`.

## 2. Button: `src/shared/components/ui/Button.tsx`

| Variant             | Use for                                                | Looks like        |
| ------------------- | ------------------------------------------------------ | ----------------- |
| `primary` (default) | The **one** main action on a screen                    | Amber             |
| `secondary`         | Filters, export, cancel                                | White with border |
| `ghost`             | Small text actions ("View all")                        | Green text        |
| `danger`            | Destructive or blocking actions (always confirm first) | Red               |

Sizes: `sm` (32px), `md` (40px, default), `lg` (48px, for field screens and big touch targets).

![Button variants, sizes, icon-only and loading](assets/design-system/buttons.svg)

```tsx
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

<Button leftIcon={<Icon name="plus" />}>New permit</Button>
<Button variant="secondary" leftIcon={<Icon name="sliders" />}>Filters</Button>
<Button variant="ghost" size="sm">View all</Button>
<Button variant="danger">Block felling</Button>
<Button size="lg" fullWidth>Save tree</Button>            {/* field screens */}
<Button loading>Saving…</Button>
<Button iconOnly variant="secondary" aria-label="Notifications"><Icon name="bell" /></Button>

{/* A link that looks like a button */}
<Link href="/licence-permit/felling-permit/new" className={buttonClassName({ variant: 'primary' })}>New permit</Link>
```

## 3. Sidebar: `src/shared/components/layout/Sidebar.tsx`

This is navigation Option B:

- **Desktop:** one module opens at a time, with its pages listed under it.
- **Phone (≤ 760px):** the sidebar becomes an icon rail, and tapping a module shows its pages in a pop-out.

![Sidebar on desktop and on phone](assets/design-system/sidebar.svg)

```tsx
import { Sidebar } from '@/shared/components/layout/Sidebar';
import { NAVIGATION } from '@/shared/config/navigation';

<div style={{ display: 'flex', minHeight: '100vh' }}>
  <Sidebar
    groups={NAVIGATION}
    user={{ name: 'Admin Manager', role: 'Administrator', initials: 'AM' }}
    badges={{ 'licence.expiry-alerts': 3, 'site.tree-approval': 9 }} // live counts from the API
    t={t} // i18n function, optional
  />
  <main style={{ flex: 1, minWidth: 0 }}>{children}</main>
</div>;
```

- **Adding or renaming a page in the menu:** edit `src/shared/config/navigation.ts`, not the component.
- Each menu `id` is also its translation key (`nav.<id>.label`) and its badge key.
- The active page is highlighted automatically from the URL.

## 4. Forms, dialogs and page parts

All in `src/shared/components/` and built on the tokens. Text is passed in already translated with `t()`.

| Component                  | Use for                                                       | Example                                                                                                                                                                                    |
| -------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TextField`                | Text, email, password (`revealable` adds show/hide)           | `<TextField label={t('users.form.email')} type="email" error={errors.email} required />`                                                                                                   |
| `SelectField`              | Drop-downs                                                    | `<SelectField label={t('users.col.role')} options={roleOptions} placeholder={t('common.all')} />`                                                                                          |
| `Checkbox`, `RadioGroup`   | Yes/no and one-of-many                                        | `<RadioGroup legend={t('users.reset.method')} name="m" options={…} value={v} onChange={setV} />`                                                                                           |
| `Dialog`                   | Popups (wireframe section 18)                                 | `<Dialog open={open} onClose={close} title={…} footer={<Button>…</Button>}>…</Dialog>`                                                                                                     |
| `Stepper`                  | Steps in a long popup or form (Information → Review)          | `<Stepper steps={[…]} current={step} label={t('common.progress')} completedLabel={t('common.completed')} onStepClick={setStep} />`                                                         |
| `FormSection`, `FullWidth` | Numbered group of fields ("01 Record information")            | `<FormSection number="01" title={…}><TextField …/><FullWidth><TextField …/></FullWidth></FormSection>`                                                                                     |
| `ConfirmDialog`            | Approve / reject / cancel, with an optional reason            | `<ConfirmDialog open onClose={close} title={…} confirmLabel={t('common.reject')} tone="danger" reason={{ label: t('common.reason'), required: true }} onConfirm={(r) => reject(id, r)} />` |
| `RowMenu`                  | The ••• actions menu on a table row                           | `<RowMenu label={t('common.moreActions', { name: ref })} items={[{ label: t('common.view'), icon: 'eye', onSelect }]} />`                                                                  |
| `HelpTip`                  | A "?" next to a heading that explains what the feature is for | `<HelpTip label={t('ui.whatIsThis')}>{t('x.help')}</HelpTip>`                                                                                                                              |
| `Badge`                    | Status pills                                                  | `<Badge tone="ok">{t('users.status.ACTIVE')}</Badge>`                                                                                                                                      |
| `Callout`                  | Error / warning / success messages                            | `<Callout tone="crit">{t('auth.errors.ACCOUNT_LOCKED')}</Callout>`                                                                                                                         |
| `Card`                     | Content boxes                                                 | `<Card title={t('profile.details')}>…</Card>`                                                                                                                                              |
| `LinkTabs`                 | Tabs that are separate pages                                  | `<LinkTabs label="…" tabs={[{ href, label }]} />`                                                                                                                                          |
| `PageHeader`               | Breadcrumb + title + actions at the top of every page         | `<PageHeader breadcrumb={[…]} title={t('users.title')} actions={…} />`                                                                                                                     |

### List and report pages (one layout everywhere)

Every register and report page uses the same order, so people who move between modules always know
where to look: **PageHeader → StatTiles → Tabs (if any) → FilterBar → DataTable → popups**.
How these pages should behave (urgent rows first, status words, roles, wording, mobile) is in
[`docs/ux-guidelines.md`](ux-guidelines.md).

| Component                                   | Use for                                                            | Example                                                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `PageBody`, `Stack`, `SplitLayout` (layout) | Standard page padding / section spacing / main + side panel        | `<PageBody><PageHeader …/>…</PageBody>`                                                                             |
| `StatTiles`                                 | Summary numbers at the top; a tile can filter the list             | `<StatTiles label={t('ui.summary')} tiles={[{ id: 'overdue', label, value: 3, tone: 'crit', onClick }]} />`         |
| `Tabs`                                      | In-page tabs (`LinkTabs` is for tabs that are separate pages)      | `<Tabs label={t('ui.tabs')} tabs={[{ id: 'open', label, count: 4 }]} value={tab} onChange={setTab} />`              |
| `FilterBar`                                 | Search + filters that apply at once, "Clear filters", count        | `<FilterBar search={{ label, value: q, onChange: setQ }} summary={t('ui.showing', { count, total })}>…</FilterBar>` |
| `DataTable`, `tableStyles`                  | The list table; `num`, `mono`, `ref`, `link`, `actions`, `rowCrit` | `<DataTable caption={…}><thead>…</thead><tbody>…</tbody></DataTable>`                                               |
| `EmptyState`                                | Empty list or no filter match, with the next step                  | `<EmptyState title={t('ui.noMatch')} text={t('ui.noMatchHint')} />`                                                 |
| `Meter`                                     | Quota / credit / utilisation bar (number always shown)             | `<Meter value={80} label={…} warnAt={80} critAt={100} />`                                                           |
| `DetailList`                                | Label / value pairs in a details popup or side panel               | `<DetailList items={[{ label: t('x.permit'), value: 'FP-2026-001' }]} />`                                           |
| `PrintButton`, `PrintSheet` (WR-07)         | Invoices, credit notes, statements, report print / PDF             | `<PrintButton label={t('ui.printOrPdf')} /><PrintSheet title={…}>…</PrintSheet>`                                    |
| `PdfDocument` (WR-07)                       | Download a ready-to-print A4 PDF (delivery note, tags)             | `await new PdfDocument({ title }).heading(…).fields(…).table(…).download('DN-2026-088')`                            |
| `Pagination`                                | Pager for card grids (DataTable has its own)                       | `<Pagination page={p} pageSize={12} total={n} onPage={setP} />`                                                     |

**What the shared list parts do for you (don't rebuild these in a module):**

- **Breadcrumbs:** the app shell draws `Home / Section / Page` from the sidebar menu on every page.
  Every level except the current page is a link; the section opens its first page in the menu.
  Pass `breadcrumb` to `PageHeader` only to add deeper levels (a record's name, as the 3rd item onwards).
- **`DataTable`:** pages of 10 rows with a pager (rows per page 10/25/50/100), back to page 1 when a
  filter changes. On phones every row becomes a card with the column names as labels, 5 cards a page
  so the pager is close (until someone picks another "Rows per page"). Use
  `pageSize={false}` for short fixed tables (document lines, totals), `mobile="scroll"` for wide
  number grids, and `empty={<EmptyState …/>}` for the empty state.
  Give the row-buttons cell `className={tableStyles.actions}`: on phones it then takes a full line at the
  bottom of the card. Buttons in a card never break inside a word, and a row of them wraps.
  A list the server pages (FR-02 users) uses `pageSize={false}` and the shared `Pagination` under it.
- **`FilterBar`:** the search and up to two filters share one row (they wrap only when the screen is
  too narrow). With more than two filters they fold behind a **Filters (n)** button. The bar counts its
  direct children, so when the filters come from one component of your own, pass `collapsible`. Pass
  `activeCount` (how many are set), `onClear` (only when something is set) and `actions` (e.g. Export CSV).
  Filters apply as they change; there is no "Apply" button. A switch such as "All · Unread · Critical"
  goes in as a child with `data-fit="content"` so it keeps its width.
- **`StatTiles` and `Card`:** every tile shows a related icon (chosen from the tile id / label by
  `iconFor`, or pass `icon`). `Card` takes `icon` for its heading. A tile can also have a
  `subtitle` (under the label: "This month"), a `unit` after the value ("m³", "L", "h"), a
  `progress` bar (`{ value, max, label }`, the shared `Meter`: green, amber, red) and a `hint` line.
  `onClick` makes a tile filter the list; `href` makes it a link to the page behind the number
  (dashboards). The role dashboards use the same `StatTiles` for "At a glance".
- **Dashboard charts (WR-02 widgets):** `bars` (columns over time; a legend only with two or more
  series), `hbars` (ranked bars with the name and value above each bar; pass `tone` for a status
  breakdown, which adds its icon so colour is never the only sign) and `donut` (part of a whole, at
  most six slices). Each can take `viewAllHref`. Prefer a chart over a second table on a dashboard.
- **Top bar:** typing in the search lists the menu pages the role can open (Enter opens the first);
  the empty search shows quick links. The online state is the dot on the avatar; offline shows a pill.
- **`PeriodSelect`** (`src/shared/lib/period.ts`): the one "This month / Last 3 months / This year /
  Last year" picker for reports.
- **`useUrlParam('view')`** (`src/shared/hooks`): keep the open record, tab or form in the address so the
  browser Back button returns to the list instead of leaving the module.
- **CSV:** `downloadCsv(name, columns, rows)` from `src/shared/lib/csv.ts` (Excel-safe UTF-8, quoted, formula-safe).
- **PDF:** `new PdfDocument({ title })` from WR-07 builds a print-ready A4 PDF file (headings, fields,
  tables that continue on the next page, signature lines) in all three languages.
- **Dates:** always `formatDate` / `formatDateTime`. They follow the date format the administrator
  picks in Settings → General (FR-58), for every user.

Numbers: `formatLkr`, `formatM3`, `formatNumber`, `formatPercent` in `src/shared/lib/format.ts`.
Business-rule messages: show `t(result.messageKey, result.params)` from `src/business-rules/br-xx-*` in a
`Callout`; the message already names the rule (e.g. "(BR-08)") so staff learn why something is blocked.

Real examples: `src/modules/user-access/fr-01-authentication/` and `fr-02-user-management/`.

**Popups for record actions.** Create, view, edit, approve and reject records in popups on the list
page, so users don't wait for page loads. The FR template (`docs/templates/fr-module/`) does this
already. Use a full page instead for long forms, offline field capture, or records people need to
link to or print. The table "Popup or page?" in `docs/templates/fr-module/README.md` has the details.
Shared words for these actions are in `common.*` (`view`, `edit`, `approve`, `reject`, `reason`, `save`) and
`status.*` (`draft`, `pending`, `approved`, `rejected`).

**Form popups** follow the approved layout: module name above the title (`eyebrow`), a `Stepper` under the
header (`subheader`), numbered `FormSection` cards (`bodyTone="sections"`), and Cancel on the left
(`footerStart`) with Back / Save as draft / Continue on the right. `ExampleFormDialog` in the FR template is
the working example.

## 5. Icons: `src/shared/components/ui/Icon.tsx`

`<Icon name="truck" />`. The icon takes the text colour of its parent. The available names are listed in the file. To add an icon, copy its paths from [lucide.dev](https://lucide.dev).
