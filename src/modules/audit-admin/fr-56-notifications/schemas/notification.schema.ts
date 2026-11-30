/**
 * Fixed lists for FR-56 (event types and the rules for personal preferences).
 * The admin rule editor (Phase 2) will build on the same event list.
 */
import type {
  ChannelChoice,
  NotificationLevel,
  NotificationModule,
  NotificationPreferences,
} from '../types/notification.types';

export interface EventType {
  id: string;
  module: NotificationModule;
  /** Default level when this event is raised. */
  level: NotificationLevel;
  /** Requirement or business rule behind it (shown as a hint). */
  source: string;
  defaults: ChannelChoice;
}

const choice = (inApp: boolean, email: boolean, sms: boolean): ChannelChoice => ({ inApp, email, sms });

/** Events a person can choose channels for. Critical events can never be switched off in the app. */
export const EVENT_TYPES: EventType[] = [
  {
    id: 'permit-expiry',
    module: 'licence',
    level: 'warn',
    source: 'FR-07 · BR-06',
    defaults: choice(true, true, false),
  },
  { id: 'quota-used', module: 'licence', level: 'warn', source: 'FR-06', defaults: choice(true, true, false) },
  {
    id: 'felling-blocked',
    module: 'site',
    level: 'critical',
    source: 'BR-02 · BR-06',
    defaults: choice(true, true, true),
  },
  { id: 'approval-waiting', module: 'site', level: 'info', source: 'BR-07', defaults: choice(true, true, false) },
  { id: 'entry-deadline', module: 'site', level: 'warn', source: 'BR-10', defaults: choice(true, false, false) },
  { id: 'logs-missing', module: 'transport', level: 'critical', source: 'BR-11', defaults: choice(true, true, true) },
  { id: 'low-stock', module: 'inventory', level: 'warn', source: 'FR-32 · BR-05', defaults: choice(true, true, false) },
  { id: 'credit-limit', module: 'sales', level: 'warn', source: 'BR-08', defaults: choice(true, true, false) },
  { id: 'order-dispatch', module: 'sales', level: 'ok', source: 'FR-37', defaults: choice(true, false, false) },
  { id: 'sync-failed', module: 'system', level: 'warn', source: 'WR-05', defaults: choice(true, false, false) },
];

export const eventById = (id: string) => EVENT_TYPES.find((e) => e.id === id);

/** Critical alerts are always shown in the app and ignore quiet hours: safety first. */
export const alwaysInApp = (eventId: string) => eventById(eventId)?.level === 'critical';

export function defaultPreferences(): NotificationPreferences {
  return {
    events: Object.fromEntries(EVENT_TYPES.map((e) => [e.id, { ...e.defaults }])),
    quietHours: { enabled: false, from: '20:00', to: '06:00' },
  };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Returns an error code for the quiet-hours fields, or null when they are valid. */
export function validateQuietHours(q: {
  enabled: boolean;
  from: string;
  to: string;
}): 'invalidTime' | 'sameTime' | null {
  if (!q.enabled) return null;
  if (!TIME.test(q.from) || !TIME.test(q.to)) return 'invalidTime';
  if (q.from === q.to) return 'sameTime';
  return null;
}
