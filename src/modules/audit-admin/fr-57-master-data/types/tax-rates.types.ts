/** FR-57 tax rates (S-12.10). A rate is never edited: a new one starts on a later date. */
export const TAX_TYPES = ['VAT', 'LEVY', 'OTHER'] as const;
export const TAX_APPLIES_TO = ['LOCAL_SALES', 'EXPORT_SALES'] as const;

export type TaxStatus = 'PENDING' | 'SCHEDULED' | 'ACTIVE' | 'EXPIRED' | 'REJECTED';

export interface TaxRate {
  id: number;
  code: string;
  name: string;
  taxType: (typeof TAX_TYPES)[number];
  ratePct: number;
  appliesTo: (typeof TAX_APPLIES_TO)[number];
  effectiveFrom: string;
  effectiveTo?: string;
  status: TaxStatus;
  /** True when the signed-in user created it, so cannot approve it (BR-07). */
  mine: boolean;
  createdBy?: string;
  decidedBy?: string;
  decisionNote?: string;
}

export type TaxRateInput = Pick<TaxRate, 'code' | 'name' | 'taxType' | 'ratePct' | 'appliesTo' | 'effectiveFrom'>;

export type TaxFailure = 'DUPLICATE_CODE' | 'TAX_RATE_DATE' | 'INVALID_STATUS' | 'generic';
