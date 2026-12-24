export type PriceStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'RETIRED';

export interface PriceItem {
  id: number;
  species: string;
  grade: string;
  size: string;
  price: number;
  discount: number;
  effectiveDate: string;
  /** Set for prices saved on the server. */
  status?: PriceStatus;
  version?: number;
}

export interface PriceFormData {
  species: string;
  grade: string;
  size: string;
  price: string;
  discount: string;
}