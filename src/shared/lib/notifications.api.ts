/**
 * The bell in the top bar and the sidebar counts import from here. The real code now lives in
 * FR-56 (src/modules/audit-admin/fr-56-notifications/api/notifications.api.ts); this file only
 * re-exports it so those places did not have to change.
 */
export {
  clearNotifications,
  getMenuCounts,
  listNotifications,
  markNotificationsRead,
  NOTIFICATIONS_CHANGED,
} from '@/modules/audit-admin/fr-56-notifications/api/notifications.api';
export type {
  AppNotification,
  NotificationLevel,
} from '@/modules/audit-admin/fr-56-notifications/types/notification.types';
