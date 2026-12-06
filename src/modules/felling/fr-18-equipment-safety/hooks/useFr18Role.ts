'use client';

/**
 * The signed-in user's role for FR-18.
 *
 * Login (FR-01) is not built yet, so while the API is in mock mode the role is a preview choice kept in
 * localStorage. When FR-01 provides the session, replace the body of this hook with the real user and
 * remove the role switcher; nothing else in FR-18 needs to change.
 */
import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { USE_MOCK } from '../api/config';
import { FR18_ROLES, type Fr18Role, type Fr18User } from '../types/roles.types';

const STORAGE_KEY = 'fr18.mockRole';
const DEFAULT_ROLE: Fr18Role = 'FIELD_SUPERVISOR';
const MOCK_NAMES: Record<Fr18Role, string> = {
  ADMIN: 'Admin Manager',
  MANAGEMENT: 'Director',
  COMPLIANCE: 'Compliance Officer',
  FIELD_SUPERVISOR: 'Nimal Perera',
  TRANSPORT: 'Transport Coordinator',
  YARD: 'Yard Manager',
  SALES: 'Sales Officer',
  ACCOUNTANT: 'Accountant',
};

const listeners = new Set<() => void>();

function readRole(): Fr18Role {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return FR18_ROLES.includes(stored as Fr18Role) ? (stored as Fr18Role) : DEFAULT_ROLE;
  } catch {
    return DEFAULT_ROLE;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFr18Role(): {
  user: Fr18User;
  /** True while the role is a mock preview choice (no login yet). */
  isMock: boolean;
  setRole: (role: Fr18Role) => void;
} {
  const role = useSyncExternalStore(subscribe, readRole, () => DEFAULT_ROLE);

  const setRole = useCallback((next: Fr18Role) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage blocked (private mode): the choice just won't survive a reload.
    }
    listeners.forEach((listener) => listener());
  }, []);

  const user = useMemo<Fr18User>(() => ({ name: MOCK_NAMES[role], role }), [role]);

  return { user, isMock: USE_MOCK, setRole };
}
