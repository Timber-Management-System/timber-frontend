/**
 * Roles from the proposal, §12 "User roles and access" (one per column of the access table).
 * Until login exists (FR-01), the active role comes from useFr18Role (mock).
 */
export const FR18_ROLES = [
  'ADMIN',
  'MANAGEMENT',
  'COMPLIANCE',
  'FIELD_SUPERVISOR',
  'TRANSPORT',
  'YARD',
  'SALES',
  'ACCOUNTANT',
] as const;

export type Fr18Role = (typeof FR18_ROLES)[number];

/** C = create, R = read, U = update, A = approve (proposal §12). */
export type Fr18Permission = 'C' | 'R' | 'U' | 'A';

export interface Fr18User {
  name: string;
  role: Fr18Role;
}
