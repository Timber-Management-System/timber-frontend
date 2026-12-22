import type {
  BackendCustomerRequest,
  BackendCustomerResponse,
  CustomerListItem,
  NewCustomerFormInput,
  UpdateCustomerFormInput,
} from '../types/customer.types';

export function parsePaymentTermsToDays(terms: string): number {
  const match = terms.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

export function formatDaysToPaymentTerms(days: number | null | undefined): string {
  if (!days || days <= 0) return 'Payment terms: Cash';
  return `Payment terms: ${days} days`;
}

/**
 * Validates Add Customer form before sending to API
 */
export function validateNewCustomerInput(input: NewCustomerFormInput): string | null {
  if (!input.name.trim()) return 'Customer Name is required.';
  if (!input.type.trim()) return 'Customer Type is required.';
  if (!input.phone.trim()) return 'Phone Number is required.';
  if (input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return 'Please enter a valid Email Address.';
  }
  if (input.creditLimit < 0) return 'Credit Limit cannot be negative.';
  return null;
}

/**
 * Maps Frontend NewCustomerFormInput -> Spring Boot CustomerRequest (POST)
 */
export function toCreateCustomerRequest(input: NewCustomerFormInput): BackendCustomerRequest {
  const isInactive = input.status === 'Inactive';
  const metaNotes: string[] = [];
  if (input.idOrBrNumber.trim()) metaNotes.push(`ID/BR: ${input.idOrBrNumber.trim()}`);
  if (input.taxType) metaNotes.push(`Tax: ${input.taxType} (${input.taxRate}%)`);
  if (input.taxOrVatNumber.trim()) metaNotes.push(`TIN/VAT: ${input.taxOrVatNumber.trim()}`);
  if (input.notes.trim()) metaNotes.push(input.notes.trim());

  return {
    customerCode: input.customerCode.trim(),
    name: input.name.trim(),
    type: input.type.trim(),
    creditLimit: Number(input.creditLimit) || 0,
    paymentTermsDays: parsePaymentTermsToDays(input.paymentTerms),
    onHold: isInactive,
    holdReason: metaNotes.length > 0 ? metaNotes.join(' | ') : undefined,
    contactName: input.idOrBrNumber.trim() || undefined,
    email: input.email.trim() || undefined,
    phone: input.phone.trim(),
    address: input.address.trim() || undefined,
    portalAccess: 'NONE',
  };
}

/**
 * Maps Frontend UpdateCustomerFormInput -> Spring Boot CustomerRequest (PUT with version)
 */
export function toUpdateCustomerRequest(input: UpdateCustomerFormInput): BackendCustomerRequest {
  const isInactive = input.status === 'Inactive';
  const metaNotes: string[] = [];
  if (input.idOrBrNumber.trim() && input.idOrBrNumber !== '-') {
    metaNotes.push(`ID/BR: ${input.idOrBrNumber.trim()}`);
  }
  if (input.taxType) metaNotes.push(`Tax: ${input.taxType} (${input.taxRate}%)`);
  if (input.tinOrVatNumber.trim() && input.tinOrVatNumber !== '-') {
    metaNotes.push(`TIN/VAT: ${input.tinOrVatNumber.trim()}`);
  }
  if (input.notes.trim()) metaNotes.push(input.notes.trim());

  return {
    name: input.name.trim(),
    type: input.type.trim(),
    creditLimit: Number(input.creditLimit) || 0,
    paymentTermsDays: parsePaymentTermsToDays(input.paymentTerms),
    onHold: isInactive,
    holdReason: metaNotes.length > 0 ? metaNotes.join(' | ') : '',
    contactName: input.idOrBrNumber.trim() || undefined,
    email: input.email.trim() && input.email !== '-' ? input.email.trim() : undefined,
    phone: input.phone.trim(),
    address: input.address.trim() && input.address !== '-' ? input.address.trim() : undefined,
    version: input.version,
  };
}

/**
 * Maps BackendCustomerResponse -> UI CustomerListItem
 */
export function mapBackendCustomerToListItem(row: BackendCustomerResponse): CustomerListItem {
  return {
    id: row.id,
    customerCode: row.customerCode,
    name: row.name || 'Unnamed Customer',
    type: row.type || 'Retailer',
    phone: row.phone || '-',
    email: row.email || '-',
    creditLimit: Number(row.creditLimit ?? 0),
    paymentTermsDays: Number(row.paymentTermsDays ?? 0),
    status: row.onHold ? 'Inactive' : 'Active',
    onHold: Boolean(row.onHold),
    version: row.version ?? 0,
  };
}
