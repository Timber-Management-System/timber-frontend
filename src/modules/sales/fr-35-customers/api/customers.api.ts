import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import type {
  BackendCustomerRequest,
  BackendCustomerResponse,
  CustomerListItem,
} from '../types/customer.types';
import { mapBackendCustomerToListItem } from '../schemas/customer.schema';

const CUSTOMERS_ENDPOINT = '/sales/customers';

export interface BackendCustomerDocument {
  id: number;
  customerId: number;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedBy: string | null;
  createdAt: string;
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1'
).replace(/\/$/, '');

function getDocumentsApiBase(): string {
  return API_BASE_URL.endsWith('/api/v1') ? API_BASE_URL : `${API_BASE_URL}/api/v1`;
}

function readCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

const MOCK_CUSTOMER_DOCUMENTS_DB: BackendCustomerDocument[] = [];

const MOCK_CUSTOMERS_DB: BackendCustomerResponse[] = [
  {
    id: 1,
    customerCode: 'CUS-001',
    name: 'Evergreen Builders',
    type: 'Contractor',
    creditLimit: 50000,
    paymentTermsDays: 30,
    onHold: false,
    holdReason: 'BR-204918-W',
    contactName: 'BR-204918-W',
    email: 'orders@evergreenbuilders.lk',
    phone: '+94 77 555 0101',
    address: 'No. 48, Main Street, Peliyagoda',
    portalAccess: 'NONE',
    version: 0,
    createdAt: '2026-11-01T08:00:00Z',
    createdBy: 1,
    updatedAt: '2026-11-01T08:00:00Z',
    updatedBy: 1,
  },
  {
    id: 2,
    customerCode: 'CUS-002',
    name: 'Oakwood Timber Co.',
    type: 'Wholesaler',
    creditLimit: 100000,
    paymentTermsDays: 30,
    onHold: false,
    holdReason: 'BR-998120-W',
    contactName: 'BR-998120-W',
    email: 'sales@oakwoodtimber.lk',
    phone: '+94 77 555 0102',
    address: 'No. 12, Kandy Road, Kadawatha',
    portalAccess: 'NONE',
    version: 0,
    createdAt: '2026-11-02T09:00:00Z',
    createdBy: 1,
    updatedAt: '2026-11-02T09:00:00Z',
    updatedBy: 1,
  },
];

export const customersApi = {
  async listCustomers(): Promise<CustomerListItem[]> {
    if (USE_MOCK_API) {
      return MOCK_CUSTOMERS_DB.map(mapBackendCustomerToListItem);
    }
    const rows = await api.list<BackendCustomerResponse>(CUSTOMERS_ENDPOINT, {
      sort: 'id,desc',
    });
    return rows.map(mapBackendCustomerToListItem);
  },

  async getCustomer(id: string | number): Promise<BackendCustomerResponse> {
    if (USE_MOCK_API) {
      const found = MOCK_CUSTOMERS_DB.find((c) => String(c.id) === String(id)) ?? MOCK_CUSTOMERS_DB[0];
      return { ...found, id: Number(id) || found.id };
    }
    return api.get<BackendCustomerResponse>(`${CUSTOMERS_ENDPOINT}/${encodeURIComponent(String(id))}`);
  },

  async createCustomer(payload: BackendCustomerRequest): Promise<BackendCustomerResponse> {
    if (USE_MOCK_API) {
      const created: BackendCustomerResponse = {
        id: Date.now(),
        customerCode: payload.customerCode ?? `CUS-${Math.floor(100 + Math.random() * 900)}`,
        name: payload.name ?? 'New Customer',
        type: payload.type ?? 'Retailer',
        creditLimit: payload.creditLimit ?? 0,
        paymentTermsDays: payload.paymentTermsDays ?? 0,
        onHold: Boolean(payload.onHold),
        holdReason: payload.holdReason ?? null,
        contactName: payload.contactName ?? null,
        email: payload.email ?? null,
        phone: payload.phone ?? null,
        address: payload.address ?? null,
        portalAccess: payload.portalAccess ?? 'NONE',
        version: 0,
        createdAt: new Date().toISOString(),
        createdBy: 1,
        updatedAt: new Date().toISOString(),
        updatedBy: 1,
      };
      MOCK_CUSTOMERS_DB.unshift(created);
      return created;
    }
    return api.post<BackendCustomerResponse>(CUSTOMERS_ENDPOINT, payload);
  },

  async updateCustomer(
    id: string | number,
    payload: BackendCustomerRequest,
  ): Promise<BackendCustomerResponse> {
    if (USE_MOCK_API) {
      const idx = MOCK_CUSTOMERS_DB.findIndex((c) => String(c.id) === String(id));
      const existing = idx >= 0 ? MOCK_CUSTOMERS_DB[idx] : MOCK_CUSTOMERS_DB[0];
      const updated: BackendCustomerResponse = {
        ...existing,
        ...payload,
        version: existing.version + 1,
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) MOCK_CUSTOMERS_DB[idx] = updated;
      return updated;
    }
    return api.put<BackendCustomerResponse>(
      `${CUSTOMERS_ENDPOINT}/${encodeURIComponent(String(id))}`,
      payload,
    );
  },
};

export const customerDocumentsApi = {
  async listDocuments(customerId: string | number): Promise<BackendCustomerDocument[]> {
    if (USE_MOCK_API) {
      return MOCK_CUSTOMER_DOCUMENTS_DB.filter(
        (doc) => String(doc.customerId) === String(customerId),
      );
    }
    return api.get<BackendCustomerDocument[]>(
      `${CUSTOMERS_ENDPOINT}/${encodeURIComponent(String(customerId))}/documents`,
    );
  },

  async uploadDocument(
    customerId: string | number,
    file: File,
  ): Promise<BackendCustomerDocument> {
    if (USE_MOCK_API) {
      const created: BackendCustomerDocument = {
        id: Date.now(),
        customerId: Number(customerId) || 0,
        fileName: file.name,
        contentType: file.type || 'application/pdf',
        fileSize: file.size,
        uploadedBy: 'Staff',
        createdAt: new Date().toISOString(),
      };
      MOCK_CUSTOMER_DOCUMENTS_DB.unshift(created);
      return created;
    }

    const formData = new FormData();
    formData.append('file', file);

    const csrf = readCsrfToken();
    const res = await fetch(
      `${getDocumentsApiBase()}${CUSTOMERS_ENDPOINT}/${encodeURIComponent(String(customerId))}/documents`,
      {
        method: 'POST',
        credentials: 'include',
        headers: csrf ? { 'X-XSRF-TOKEN': csrf } : undefined,
        body: formData,
      },
    );

    if (!res.ok) {
      let msg = `Failed to upload document (${res.status})`;
      try {
        const errBody = await res.json();
        if (errBody?.message) msg = errBody.message;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(msg);
    }

    return (await res.json()) as BackendCustomerDocument;
  },

  getDownloadUrl(
    customerId: string | number,
    documentId: string | number,
    inline = false,
  ): string {
    return `${getDocumentsApiBase()}${CUSTOMERS_ENDPOINT}/${encodeURIComponent(
      String(customerId),
    )}/documents/${encodeURIComponent(String(documentId))}/download?inline=${inline}`;
  },

  async deleteDocument(
    customerId: string | number,
    documentId: string | number,
  ): Promise<void> {
    if (USE_MOCK_API) {
      const idx = MOCK_CUSTOMER_DOCUMENTS_DB.findIndex(
        (doc) =>
          String(doc.customerId) === String(customerId) &&
          String(doc.id) === String(documentId),
      );
      if (idx >= 0) MOCK_CUSTOMER_DOCUMENTS_DB.splice(idx, 1);
      return;
    }

    const csrf = readCsrfToken();
    const res = await fetch(
      `${getDocumentsApiBase()}${CUSTOMERS_ENDPOINT}/${encodeURIComponent(
        String(customerId),
      )}/documents/${encodeURIComponent(String(documentId))}/delete`,
      {
        method: 'POST',
        credentials: 'include',
        headers: csrf ? { 'X-XSRF-TOKEN': csrf } : undefined,
      },
    );

    if (!res.ok) {
      let msg = `Failed to delete document (${res.status})`;
      try {
        const errBody = await res.json();
        if (errBody?.message) msg = errBody.message;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(msg);
    }
  },
};
