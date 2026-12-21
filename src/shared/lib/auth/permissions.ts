import type { RoleId } from './roles';

/**
 * Role-based access control (FR-01). The DEFAULT matrix is the proposal's section 12 table
 * (pre-filled on S-01.7 Roles & permissions). Admins can change it on that screen; the user's
 * real permissions always come from their session (the backend has the final say).
 *
 * C = create, R = read, U = update, A = approve, D = delete.
 * Delete is never granted: records are deactivated or corrected by a logged adjustment (BR-09).
 */
export const AREAS = [
  'users-settings',
  'licences-permits',
  'trees-felling',
  'transport',
  'production',
  'inventory',
  'customers-sales',
  'invoices-payments',
  'procurement',
  'reports',
] as const;
export type Area = (typeof AREAS)[number];

export const ACTIONS = ['C', 'R', 'U', 'A', 'D'] as const;
export type Action = (typeof ACTIONS)[number];

/** For each area, the actions allowed, written as a string such as "CRUA". Missing area = no access. */
export type PermissionSet = Partial<Record<Area, string>>;

const BACKEND_ACTION: Record<Exclude<Action, 'D'>, string> = {
  C: 'CREATE',
  R: 'READ',
  U: 'UPDATE',
  A: 'APPROVE',
};

const ALL_READ: PermissionSet = {
  'licences-permits': 'R',
  'trees-felling': 'R',
  transport: 'R',
  production: 'R',
  inventory: 'R',
  'customers-sales': 'R',
  'invoices-payments': 'R',
  procurement: 'R',
  reports: 'R',
};

export const DEFAULT_PERMISSIONS: Record<RoleId, PermissionSet> = {
  // --- Proposal section 12 ---
  ADMIN: { ...ALL_READ, 'users-settings': 'CRU' },
  MANAGEMENT: { ...ALL_READ, 'users-settings': 'R', 'customers-sales': 'RA', reports: 'CRU' },
  COMPLIANCE: {
    'licences-permits': 'CRUA',
    'trees-felling': 'R',
    transport: 'R',
    production: 'R',
    inventory: 'R',
    reports: 'CRU',
  },
  FORESTRY_SUPERVISOR: {
    'licences-permits': 'R',
    'trees-felling': 'CRUA',
    transport: 'R',
    inventory: 'R',
    reports: 'R',
  },
  TRANSPORT: {
    'licences-permits': 'R',
    transport: 'CRU',
    inventory: 'R',
    'customers-sales': 'R',
    reports: 'R',
  },
  YARD_MANAGER: {
    'trees-felling': 'R',
    transport: 'R',
    production: 'CRU',
    inventory: 'CRUA',
    'customers-sales': 'R',
    procurement: 'R',
    reports: 'R',
  },
  SALES: {
    transport: 'R',
    inventory: 'R',
    'customers-sales': 'CRU',
    'invoices-payments': 'R',
    reports: 'R',
  },
  ACCOUNTANT: {
    production: 'R',
    inventory: 'R',
    'customers-sales': 'R',
    'invoices-payments': 'CRUA',
    procurement: 'R',
    reports: 'CRU',
  },
  // --- Roles from the dashboard wireframes (not in section 12: confirm with the owner) ---
  OWNER: {
    ...ALL_READ,
    'users-settings': 'R',
    'customers-sales': 'RA',
    'invoices-payments': 'RA',
    // FR-55: may schedule and edit report exports.
    reports: 'CRU',
  },
  FIELD_TEAM: { 'licences-permits': 'R', 'trees-felling': 'CRU', transport: 'R' },
  SAWMILL_MANAGER: { 'trees-felling': 'R', transport: 'R', production: 'CRU', inventory: 'R', reports: 'R' },
  PURCHASING: { inventory: 'R', procurement: 'CRU', 'invoices-payments': 'R', reports: 'R' },
  // --- External ---
  CUSTOMER: {},
  AUDITOR: { ...ALL_READ },
};

export function can(permissions: PermissionSet | string[] | undefined, area: Area, action: Action = 'R'): boolean {
  if (action === 'D') return false; // BR-09: nothing is deleted from the app
  if (Array.isArray(permissions)) {
    const backendKey = `${area.toUpperCase().replace(/-/g, '_')}:${BACKEND_ACTION[action]}`;
    return permissions.includes(backendKey);
  }
  return Boolean(permissions?.[area]?.includes(action));
}

/** Pages every signed-in user may open, whatever their role. */
const OPEN_TO_ALL = ['/dashboard', '/search', '/user-access/profile'];

/**
 * Pages open to everyone, matched exactly (sub-pages are NOT open). Each person reads and sets up their
 * own notifications (FR-56); rules, templates, channels and the delivery log need `users-settings`.
 */
const OPEN_EXACT = [
  '/audit-admin/notifications',
  '/audit-admin/notifications/inbox',
  '/audit-admin/notifications/preferences',
];

/** Which permission area a page belongs to. `null` = open to every signed-in user. */
export function areaForPath(pathname: string): Area | null {
  const is = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
  if (OPEN_TO_ALL.some(is) || OPEN_EXACT.includes(pathname.replace(/\/$/, ''))) return null;
  if (is('/user-access') || is('/audit-admin')) return 'users-settings';
  if (is('/licence-permit')) return 'licences-permits';
  if (is('/site-tree') || is('/felling')) return 'trees-felling';
  if (is('/transport')) return 'transport';
  if (is('/sawmill')) return 'production';
  if (is('/inventory')) return 'inventory';
  if (is('/sales/invoicing-payments') || is('/sales/credit-control') || is('/finance')) return 'invoices-payments';
  if (is('/sales')) return 'customers-sales';
  if (is('/procurement')) return 'procurement';
  if (is('/reports')) return 'reports';
  return null;
}

/** True if the role's permissions let the user open this page (read access). */
export function canOpenPath(permissions: PermissionSet | undefined, pathname: string): boolean {
  const area = areaForPath(pathname);
  return area === null || can(permissions, area, 'R');
}

/**
 * Customers (FR-42) only use the portal and their own profile. Pages "open to every signed-in user"
 * (dashboard, search, notifications) are staff pages, so they are not open to customers.
 */
export function customerCanOpenPath(pathname: string): boolean {
  const path = pathname.replace(/\/$/, '') || '/';
  return path === '/portal' || path.startsWith('/portal/') || path === '/user-access/profile';
}

/** Read access for a role: customers are limited to the portal, staff follow the permission matrix. */
export function roleCanOpenPath(role: string | undefined, permissions: PermissionSet | undefined, pathname: string) {
  return role === 'CUSTOMER' ? customerCanOpenPath(pathname) : canOpenPath(permissions, pathname);
}
