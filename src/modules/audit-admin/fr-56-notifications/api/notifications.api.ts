/**
 * FR-56 notifications API: the notification centre, the top-bar bell, sidebar counts and each
 * person's preferences.
 *
 * Backend (signed-in user, own notifications only): GET /notifications (paged), GET
 * /notifications/unread-count, GET /notifications/menu-counts, POST /notifications/read { ids },
 * POST /notifications/read-all, POST /notifications/clear, GET | PUT /notifications/preferences/me,
 * GET /notifications/{id}, POST /notifications/{id}/read.
 *
 * The bell (src/shared/lib/notifications.api.ts re-exports this file) and the notification centre
 * page stay in step through the NOTIFICATIONS_CHANGED browser event.
 */
import type { RoleKey } from '@/shared/lib/auth/roles';
import { api, itemsOf, type Page, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import { defaultPreferences, notifiesRole, validateQuietHours } from '../schemas/notification.schema';
import type { AppNotification, NotificationPreferences } from '../types/notification.types';

export const NOTIFICATIONS_CHANGED = 'tt:notifications-changed';

const KEY = 'notifications-v2';
const PREFS_KEY = 'notification-preferences';
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

/** Stored item: `dismissed` hides it from the lists but keeps the record (BR-09: nothing is deleted). */
type Stored = AppNotification & { dismissed?: boolean };

function make(
  id: string,
  ago: number,
  read: boolean,
  level: AppNotification['level'],
  module: AppNotification['module'],
  event: string,
  title: string,
  message: string,
  href?: string,
): Stored {
  return { id, level, module, event, title, message, createdAt: minutesAgo(ago), read, href };
}

function seed(): Stored[] {
  return [
    make(
      'n-1',
      10,
      false,
      'critical',
      'site',
      'felling-blocked',
      'Felling blocked',
      'TREE-036 exceeds the remaining quota on permit PER-012.',
      '/site-tree/tree-approval',
    ),
    make(
      'n-2',
      45,
      false,
      'critical',
      'transport',
      'logs-missing',
      'Logs missing on arrival',
      'TRP-014: 2 of 50 logs were not received at Sawmill 1.',
      '/transport/reconciliation',
    ),
    make(
      'n-6',
      90,
      false,
      'info',
      'site',
      'approval-waiting',
      'Waiting for your approval',
      '9 trees are waiting for approval.',
      '/site-tree/tree-approval',
    ),
    make(
      'n-3',
      180,
      false,
      'warn',
      'licence',
      'permit-expiry',
      'Permit expiring soon',
      'Permit PER-010 expires in 7 days.',
      '/licence-permit/expiry-alerts',
    ),
    make(
      'n-4',
      300,
      true,
      'warn',
      'licence',
      'quota-used',
      'Quota nearing limit',
      'PER-010 has used 80% of its quota.',
      '/licence-permit/quota-tracking',
    ),
    make(
      'n-7',
      600,
      true,
      'warn',
      'inventory',
      'low-stock',
      'Low stock',
      'Teak 2x4 is below its minimum level at Yard A.',
      '/inventory/stock-take-alerts',
    ),
    make(
      'n-5',
      1560,
      true,
      'ok',
      'sales',
      'order-dispatch',
      'Orders ready for dispatch',
      '5 customer orders are waiting for dispatch.',
      '/sales/dispatch',
    ),
    make(
      'n-8',
      2900,
      true,
      'warn',
      'sales',
      'credit-limit',
      'Credit limit nearly reached',
      'ABC Builders has used 95% of its credit limit.',
      '/sales/credit-control',
    ),
    make(
      'n-9',
      3000,
      true,
      'warn',
      'system',
      'sync-failed',
      'Sync failed',
      '2 field records could not be sent. They will retry when you are online.',
      '/felling/offline-capture',
    ),
    make(
      'n-10',
      4400,
      true,
      'warn',
      'site',
      'entry-deadline',
      'Entry deadline is close',
      'Felling record FEL-021 must be entered by tomorrow.',
      '/felling/offline-capture',
    ),
  ];
}

const stored = () => readMock<Stored[]>(KEY, seed);

function visible(list: Stored[]): AppNotification[] {
  return list.filter((n) => !n.dismissed).map((n) => ({ ...n, dismissed: undefined }));
}

function changed() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}

/**
 * `role` is the signed-in user's role. The real backend picks the role from the session; the mock
 * uses it to show only the notifications meant for that role.
 */
export async function listNotifications(role?: RoleKey): Promise<AppNotification[]> {
  if (!USE_MOCK_API) {
    // The backend answers with the signed-in user's page, newest first (FR-56.2).
    const page = await api.get<Page<AppNotification>>('/notifications', {
      query: { pageSize: 100 },
      cache: 'no-store',
    });
    return itemsOf(page);
  }
  await mockDelay(150);
  return visible(stored())
    .filter((n) => notifiesRole(n.event, role))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function markNotificationsRead(ids: string[] | 'all'): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post<void>('/notifications/read', { ids });
  } else {
    writeMock(
      KEY,
      stored().map((n) => (ids === 'all' || ids.includes(n.id) ? { ...n, read: true } : n)),
    );
  }
  changed();
}

/** "Clear all" in the bell: hides the notifications for this user; the log keeps them (BR-09). */
export async function clearNotifications(): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post<void>('/notifications/clear');
  } else {
    writeMock(
      KEY,
      stored().map((n) => ({ ...n, read: true, dismissed: true })),
    );
  }
  changed();
}

/**
 * Counts shown as badges on the sidebar menu, keyed by menu id (src/shared/config/navigation.ts),
 * e.g. { 'site.tree-approval': 9 }. Each module's owner can add its own count.
 */
export async function getMenuCounts(role?: RoleKey): Promise<Record<string, number>> {
  if (!USE_MOCK_API) return api.get<Record<string, number>>('/notifications/menu-counts');
  await mockDelay(150);
  // Each badge belongs to one event type, so a role only sees the badges for events it receives.
  const counts: [string, string, number][] = [
    ['licence.expiry-alerts', 'permit-expiry', 3],
    ['site.tree-approval', 'approval-waiting', 9],
    ['felling.offline-capture', 'sync-failed', 2],
    ['transport.reconciliation', 'logs-missing', 1],
  ];
  return Object.fromEntries(counts.filter(([, event]) => notifiesRole(event, role)).map(([id, , n]) => [id, n]));
}

// ---- My preferences (S-21.7) ----

export async function getMyPreferences(): Promise<NotificationPreferences> {
  if (!USE_MOCK_API) return api.get<NotificationPreferences>('/notifications/preferences/me');
  await mockDelay(150);
  const defaults = defaultPreferences();
  const saved = readMock<NotificationPreferences>(PREFS_KEY, defaultPreferences);
  // Event types added later fall back to their defaults.
  return { quietHours: saved.quietHours, events: { ...defaults.events, ...saved.events } };
}

export type PreferencesErrorCode = 'invalidTime' | 'sameTime';

export class PreferencesError extends Error {
  code: PreferencesErrorCode;
  constructor(code: PreferencesErrorCode) {
    super(code);
    this.code = code;
  }
}

export async function saveMyPreferences(prefs: NotificationPreferences): Promise<NotificationPreferences> {
  const problem = validateQuietHours(prefs.quietHours);
  if (problem) throw new PreferencesError(problem);
  if (!USE_MOCK_API) return api.put<NotificationPreferences>('/notifications/preferences/me', prefs);
  await mockDelay(250);
  writeMock(PREFS_KEY, prefs);
  return prefs;
}
