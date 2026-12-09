/**
 * Fixed lists for FR-56 (event types and the rules for personal preferences).
 * The admin rule editor (Phase 2) will build on the same event list.
 */
import type { RoleKey } from '@/shared/lib/auth/roles';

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
  /** Roles that receive this event. Everyone else never sees it (role-based notifications). */
  roles: readonly RoleKey[];
}

/** Who is told about what. Management roles see the whole company; others only their own area. */
const BOSSES = ['ADMIN', 'OWNER', 'MANAGEMENT'] as const;
const PERMIT_ROLES = [...BOSSES, 'COMPLIANCE', 'FORESTRY_SUPERVISOR', 'AUDITOR'] as const;
const FELLING_ROLES = [...BOSSES, 'COMPLIANCE', 'FORESTRY_SUPERVISOR', 'FIELD_TEAM'] as const;
const APPROVAL_ROLES = [...BOSSES, 'COMPLIANCE', 'FORESTRY_SUPERVISOR'] as const;
const FIELD_ROLES = ['FORESTRY_SUPERVISOR', 'FIELD_TEAM'] as const;
const TRANSPORT_ROLES = [...BOSSES, 'TRANSPORT', 'SAWMILL_MANAGER', 'YARD_MANAGER', 'AUDITOR'] as const;
const STOCK_ROLES = [...BOSSES, 'YARD_MANAGER', 'SAWMILL_MANAGER', 'PURCHASING'] as const;
const CREDIT_ROLES = [...BOSSES, 'SALES', 'ACCOUNTANT'] as const;
const DISPATCH_ROLES = [...BOSSES, 'SALES', 'TRANSPORT', 'YARD_MANAGER'] as const;
const SYNC_ROLES = ['ADMIN', 'FORESTRY_SUPERVISOR', 'FIELD_TEAM'] as const;

const choice = (inApp: boolean, email: boolean, sms: boolean): ChannelChoice => ({ inApp, email, sms });

/** Events a person can choose channels for. Critical events can never be switched off in the app. */
export const EVENT_TYPES: EventType[] = [
  {
    id: 'permit-expiry',
    module: 'licence',
    level: 'warn',
    source: 'FR-07 · BR-06',
    defaults: choice(true, true, false),
    roles: PERMIT_ROLES,
  },
  {
    id: 'quota-used',
    module: 'licence',
    level: 'warn',
    source: 'FR-06',
    defaults: choice(true, true, false),
    roles: PERMIT_ROLES,
  },
  {
    id: 'felling-blocked',
    module: 'site',
    level: 'critical',
    source: 'BR-02 · BR-06',
    defaults: choice(true, true, true),
    roles: FELLING_ROLES,
  },
  {
    id: 'approval-waiting',
    module: 'site',
    level: 'info',
    source: 'BR-07',
    defaults: choice(true, true, false),
    roles: APPROVAL_ROLES,
  },
  {
    id: 'entry-deadline',
    module: 'site',
    level: 'warn',
    source: 'BR-10',
    defaults: choice(true, false, false),
    roles: FIELD_ROLES,
  },
  {
    id: 'logs-missing',
    module: 'transport',
    level: 'critical',
    source: 'BR-11',
    defaults: choice(true, true, true),
    roles: TRANSPORT_ROLES,
  },
  {
    id: 'low-stock',
    module: 'inventory',
    level: 'warn',
    source: 'FR-32 · BR-05',
    defaults: choice(true, true, false),
    roles: STOCK_ROLES,
  },
  {
    id: 'credit-limit',
    module: 'sales',
    level: 'warn',
    source: 'BR-08',
    defaults: choice(true, true, false),
    roles: CREDIT_ROLES,
  },
  {
    id: 'order-dispatch',
    module: 'sales',
    level: 'ok',
    source: 'FR-37',
    defaults: choice(true, false, false),
    roles: DISPATCH_ROLES,
  },
  {
    id: 'sync-failed',
    module: 'system',
    level: 'warn',
    source: 'WR-05',
    defaults: choice(true, false, false),
    roles: SYNC_ROLES,
  },
];

/** Does this role receive this event type? Customers and custom roles with no mapping get none. */
export const notifiesRole = (eventId: string, role: RoleKey | undefined) =>
  Boolean(role && eventById(eventId)?.roles.includes(role));

/** The event types one role can choose channels for. */
export const eventsForRole = (role: RoleKey | undefined) => EVENT_TYPES.filter((e) => notifiesRole(e.id, role));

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
