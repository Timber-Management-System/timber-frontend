/** FR-56 notifications: types shared by the notification centre, the bell and the preferences page. */

export type NotificationLevel = 'critical' | 'warn' | 'ok' | 'info';

/** Which part of the system raised it (used for the "module" filter). */
export const NOTIFICATION_MODULES = ['licence', 'site', 'transport', 'inventory', 'sales', 'system'] as const;
export type NotificationModule = (typeof NOTIFICATION_MODULES)[number];

export interface AppNotification {
  id: string;
  level: NotificationLevel;
  module: NotificationModule;
  /** Event type (see EVENT_TYPES in schemas) that raised it. */
  event: string;
  title: string;
  message: string;
  /** ISO date-time. */
  createdAt: string;
  read: boolean;
  /** Page that deals with this notification. */
  href?: string;
}

export type NotificationChannel = 'inApp' | 'email' | 'sms';

export type ChannelChoice = Record<NotificationChannel, boolean>;

export interface QuietHours {
  enabled: boolean;
  /** "HH:mm", 24 hour. */
  from: string;
  to: string;
}

/** One person's choices (S-21.7). Contact details (email, phone) are NOT kept here: they come from the user profile. */
export interface NotificationPreferences {
  events: Record<string, ChannelChoice>;
  quietHours: QuietHours;
}
