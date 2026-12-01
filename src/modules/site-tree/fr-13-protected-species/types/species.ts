export interface ProtectedSpecies {
  id: number;
  name: string;
  reason: string;
  /** BR-09: species are never deleted. Deactivating takes it off the protected list but keeps the record. */
  active: boolean;
  /** Why it was deactivated (kept for the audit log). */
  deactivateReason?: string;
}
