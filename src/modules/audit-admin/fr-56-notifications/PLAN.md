# FR-56 Notifications (email, SMS, in-app): build plan (phase by phase)

Branch: `feature/fr-56-notifications` · Code: `src/modules/audit-admin/fr-56-notifications` · Routes: `/audit-admin/notifications/…`
Start every phase from the FR template (`docs/templates/fr-module/`): list page, popups, form steps, mock data.
One phase = one pull request (`feat(fr-56): phase 2 rules and rule editor`).

FR-56 is the engine behind every alert in the system. Other modules **raise events** (a permit is about to expire, stock is
low, logs are missing); FR-56 decides **who is told, on which channel, with which wording**, and keeps a log of every
message. Today the bell, the sidebar counts and the panel use placeholder data in `src/shared/lib/notifications.api.ts`
(marked TODO for this FR). Phase 1 replaces it.

## Related requirements

| Kind | Requirement                                                        | How it touches FR-56                                                                   |
| ---- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| FR   | FR-07 Expiry alerts, FR-06 Quota tracking                          | Permit expiry and quota-used alerts are the first rules (S-21.1, S-21.2, S-12.2)       |
| FR   | FR-32 Stock take alerts                                            | Low-stock rule (S-21.1)                                                                |
| FR   | FR-19 Offline field capture                                        | Mobile notifications (S-21.8), sync alerts                                             |
| FR   | FR-41 Returns and complaints                                       | Reply to customer (S-23.7) sends through FR-56                                         |
| FR   | FR-55 Export and scheduled reports                                 | Delivery log and failed-delivery retry (S-20.3, S-20.8)                                |
| FR   | FR-58 Backup and config                                            | Channels and gateways (S-21.5): email server, SMS gateway                              |
| FR   | FR-01 / FR-02 Access                                               | Everyone reads their own notifications; only admins edit rules, templates, channels    |
| FR   | FR-03 Audit log                                                    | Changes to rules and templates are logged                                              |
| FR   | FR-57 Master data                                                  | Reason codes and role lists used by rules                                              |
| WR   | WR-02 Dashboards                                                   | Bell, count badges, administrator dashboard (S-17.2)                                   |
| WR   | WR-05 Offline sync                                                 | Show queued messages offline; sync on reconnect                                        |
| WR   | WR-08 Languages                                                    | Message templates in English, Sinhala, Tamil; each user gets their own language        |
| WR   | WR-01 Responsive                                                   | Panel, preferences and the mobile view (S-21.8) work on a phone                        |
| WR   | WR-03 Search                                                       | Search past notifications                                                              |
| BR   | BR-06 Expired licence                                              | Triggers a critical alert                                                              |
| BR   | BR-02 Protected species                                            | A blocked felling attempt alerts the compliance officer                                |
| BR   | BR-05, BR-08                                                       | Negative-stock block and credit-limit block alert the right people                     |
| BR   | BR-07 Approvals                                                    | Sends "waiting for your approval" messages                                             |
| BR   | BR-10 Entry deadline                                               | Reminders before a record is overdue                                                   |
| BR   | BR-11 Transport tolerance                                          | Triggers an investigation alert                                                        |
| BR   | BR-09 No delete                                                    | The delivery log is **never deleted or edited**; failed sends are retried, not removed |
| NFR  | Accessibility, responsive, languages, security, audit, performance | See the checklist below                                                                |

## Status

| Phase | State                                                                                                                                                                                                                                                 |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Built: notification centre, my preferences, phone layout, access fix. S-12.1, S-21.7 and S-21.8 were **not** compared with Figma (tool limit reached); check them when Figma is available. Text is English only for now (si/ta fall back to English). |
| 2-6   | Not started                                                                                                                                                                                                                                           |

## Phases

### Phase 1: notification centre and my preferences (S-12.1, S-21.7, S-21.8)

- Full notification centre page: all, unread, critical, by module; mark read; open the related page.
- **My notification preferences**: per event type, choose in-app, email, SMS; quiet hours.
- Mobile layout (S-21.8).
- Replace `src/shared/lib/notifications.api.ts` by an API inside this module and keep the old exports working
  (`listNotifications`, `markNotificationsRead`, `clearNotifications`, `getMenuCounts`), so the bell and sidebar keep working.
- **Access fix:** `/audit-admin/notifications` is open to every signed-in user (`OPEN_TO_ALL` in
  `src/shared/lib/auth/permissions.ts`), and that rule also matches every sub-route. Open only the centre and preferences
  to everyone; rules, templates, channels, escalation and the delivery log must need `users-settings`.

### Phase 2: rules and rule editor (S-21.1, S-21.2, S-12.2)

- Rules list: event, condition, who is told, channels, on or off.
- Rule editor (steps): event → condition and threshold → recipients (roles) → channels → review. Start with the events
  above (permit expiry, quota used, low stock, tolerance, entry deadline, credit limit, approvals).
- Rules can be switched off, never deleted (BR-09).

### Phase 3: message templates and test send (S-21.3, S-21.9)

- Templates per event and channel, in English, Sinhala and Tamil, with placeholders (`{permit}`, `{days}`) and a live preview.
- **Send test notification** popup.
- SMS length counter.

### Phase 4: channels, gateways and escalation (S-21.5, S-21.6)

- Email and SMS gateway settings (with FR-58). Secrets are never shown or stored in the browser; show "set / not set".
- Escalation matrix: if nobody acts within X hours, tell the next person.

### Phase 5: delivery log and retry (S-21.4, S-20.3, S-20.8)

- Delivery log: sent, delivered, failed, with reason; filters; read-only (BR-09).
- Failed delivery: retry popup. Run history for scheduled reports (FR-55).

### Phase 6: hook-ups

- Dashboards and sidebar counts read live numbers (WR-02); offline queue (WR-05); reply to customer (S-23.7, FR-41).
- Let finished modules raise events through one small function exported by this module (no module sends email itself).
- Search (WR-03), audit entries (FR-03), swap mock data for the backend.

## Non-functional checklist (every phase)

Confirm this list against the proposal's non-functional section (the proposal PDF was not available when this plan was written).

- **Accessibility:** WCAG AA; new notifications announced politely (`aria-live`); never colour alone for "critical".
- **Responsive:** works from phone width (WR-01).
- **Languages:** every UI text through `t()`; templates exist per language.
- **Security and privacy:** `usePermission` hides admin screens; the backend checks too; no gateway keys, phone numbers or emails in code, logs or browser storage.
- **Audit:** rule, template and channel changes are logged (FR-03).
- **No delete (BR-09):** log entries and rules are never deleted.
- **Reliability:** failed sends are shown and can be retried; offline users see queued items.
- **Performance:** popups for edits, paged lists, bell loads only the latest items.
- **Quality:** `npm run lint`, `typecheck`, `build` pass; browser-check the flows; mock data until the backend contract (`docs/api/`) exists, endpoints marked TODO.
