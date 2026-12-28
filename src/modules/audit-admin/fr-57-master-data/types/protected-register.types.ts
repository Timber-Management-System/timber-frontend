/** S-22.3 protected species register: FR-13's list plus species flagged in master data only. */
export interface RegisterRow {
  /** The FR-13 list entry; missing for a species flagged in master data with no legal entry yet. */
  entryId?: number;
  code?: string;
  name: string;
  scientificName?: string;
  localName?: string;
  authority?: string;
  legalReference?: string;
  status: 'PROTECTED' | 'RESTRICTED' | 'DELISTED';
  /** When and by whom the current status was set. */
  since?: string;
  approvedBy?: string;
  blockedAttempts: number;
}
