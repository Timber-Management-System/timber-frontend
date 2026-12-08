/**
 * The signed-in user as FR-18 sees it.
 * Access comes from the session's permission matrix for the "trees-felling" area (FR-01, proposal §12),
 * so an admin change on S-01.7 Roles & permissions applies here too. FR-18 never looks at role names.
 */

/** C = create, R = read, U = update, A = approve (proposal §12). */
export type Fr18Permission = 'C' | 'R' | 'U' | 'A';

export type Fr18Access = Readonly<Record<Fr18Permission, boolean>>;

export interface Fr18User {
  /** Shown in record history ("Approved by …"). */
  name: string;
  access: Fr18Access;
}
