/**
 * FR-57 volume & calculation settings (S-12.4): the one log volume method (BR-13), the bark basis
 * (BR-15) and how by-products count in yield (BR-14). Every module reads these.
 */
import type { VolumeMethod } from '@/business-rules/br-13-volume-method';
import type { BarkBasis } from '@/business-rules/br-15-bark-basis';

/** How volumes are shown: cubic metres only, or cubic metres with cubic feet next to them. */
export const VOLUME_UNITS = ['M3', 'M3_CFT'] as const;
export type VolumeUnit = (typeof VOLUME_UNITS)[number];

/** The unit diameters are measured in on site and at the yard. */
export const DIAMETER_UNITS = ['CM', 'M', 'IN'] as const;
export type DiameterUnit = (typeof DIAMETER_UNITS)[number];

/** Whether sold by-products (offcuts, sawdust) count as output or as wastage in yield (BR-14). */
export const BY_PRODUCT_TREATMENTS = ['BY_PRODUCT', 'WASTAGE'] as const;
export type ByProductTreatment = (typeof BY_PRODUCT_TREATMENTS)[number];

export interface VolumeSettingsInput {
  method: VolumeMethod;
  barkBasis: BarkBasis;
  volumeUnit: VolumeUnit;
  diameterUnit: DiameterUnit;
  byProductsCountAs: ByProductTreatment;
}

export interface VolumeSettings extends VolumeSettingsInput {
  /**
   * Date the first log was recorded. From then on the method, bark basis and diameter unit
   * cannot change (BR-13), so all figures stay comparable. Null while no log exists.
   */
  lockedSince: string | null;
  /** Who agreed the method (proposal section 11: agreed in Phase 0 discovery). */
  approvedBy: string | null;
  updatedAt: string;
  updatedBy: string;
}

/** The settings that can no longer change once a log exists. */
export const LOCKED_FIELDS = ['method', 'barkBasis', 'diameterUnit'] as const satisfies ReadonlyArray<
  keyof VolumeSettingsInput
>;

export type VolumeSettingsErrorCode = 'VOLUME_SETTINGS_LOCKED';
