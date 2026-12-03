export interface PriceItem {
  id: number;
  species: string;
  grade: string;
  size: string;
  price: number;
  discount: number;
  effectiveDate: string;
}

export interface PriceFormData {
  species: string;
  grade: string;
  size: string;
  price: string;
  discount: string;
}