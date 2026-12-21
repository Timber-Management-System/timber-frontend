/**
 * Backend DTOs for FR-35 Customers (/api/v1/sales/customers)
 */
export interface BackendCustomerResponse {
  id: number;
  customerCode: string;
  name: string | null;
  type: string | null;
  creditLimit: number | null;
  paymentTermsDays: number | null;
  onHold: boolean;
  holdReason: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  portalAccess: string | null;
  version: number;
  createdAt: string;
  createdBy: number | null;
  updatedAt: string;
  updatedBy: number | null;
}

export interface BackendCustomerRequest {
  customerCode?: string;
  name?: string;
  type?: string;
  creditLimit?: number;
  paymentTermsDays?: number;
  onHold?: boolean;
  holdReason?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  portalAccess?: string;
  version?: number;
}

/**
 * Frontend View Models
 */
export interface CustomerListItem {
  id: number | string;
  customerCode: string;
  name: string;
  type: string;
  phone: string;
  email: string;
  creditLimit: number;
  paymentTermsDays: number;
  status: 'Active' | 'Inactive';
  onHold: boolean;
  version: number;
}

export interface NewCustomerFormInput {
  customerCode: string;
  name: string;
  idOrBrNumber: string;
  type: string;
  status: 'Active' | 'Inactive';
  phone: string;
  email: string;
  address: string;
  taxType: string;
  taxOrVatNumber: string;
  taxRate: number;
  documents: string[];
  creditLimit: number;
  paymentTerms: 'Cash' | '7 days' | '14 days' | '30 days';
  notes: string;
}

export interface UpdateCustomerFormInput {
  name: string;
  idOrBrNumber: string;
  type: string;
  status: 'Active' | 'Inactive';
  phone: string;
  email: string;
  address: string;
  taxType: string;
  tinOrVatNumber: string;
  taxRate: number;
  creditLimit: number;
  paymentTerms: string;
  notes: string;
  version: number;
}
