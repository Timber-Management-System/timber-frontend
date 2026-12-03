import type { QuotationRecord } from "../types/quotation.types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const QUOTATIONS_ENDPOINT = `${API_BASE}/api/sales/quotations`;

export const MOCK_QUOTATIONS: QuotationRecord[] = [
  {
    id: "q-216",
    quoteNo: "QUO-2026-0216",
    date: "16 Nov 2026",
    isoDate: "2026-11-16",
    customerId: "1",
    customerName: "Green Wood Traders",
    validUntil: "30 Nov 2026",
    totalLkr: 245000,
    status: "Sent",
  },
  {
    id: "q-215",
    quoteNo: "QUO-2026-0215",
    date: "14 Nov 2026",
    isoDate: "2026-11-14",
    customerId: "2",
    customerName: "Evergreen Builders",
    validUntil: "28 Nov 2026",
    totalLkr: 185000,
    status: "Approved",
  },
  {
    id: "q-214",
    quoteNo: "QUO-2026-0214",
    date: "12 Nov 2026",
    isoDate: "2026-11-12",
    customerId: "3",
    customerName: "Northstar Furniture",
    validUntil: "26 Nov 2026",
    totalLkr: 320000,
    status: "Pending",
  },
  {
    id: "q-213",
    quoteNo: "QUO-2026-0213",
    date: "10 Nov 2026",
    isoDate: "2026-11-10",
    customerId: "4",
    customerName: "Cedar Creek Supplies",
    validUntil: "17 Nov 2026",
    totalLkr: 42500,
    status: "Expired",
  },
  {
    id: "q-212",
    quoteNo: "QUO-2026-0212",
    date: "08 Nov 2026",
    isoDate: "2026-11-08",
    customerId: "5",
    customerName: "Oakwood Timber Co.",
    validUntil: "22 Nov 2026",
    totalLkr: 510000,
    status: "Converted",
  },
  {
    id: "q-211",
    quoteNo: "QUO-2026-0211",
    date: "05 Nov 2026",
    isoDate: "2026-11-05",
    customerId: "6",
    customerName: "Pinecrest Construction",
    validUntil: "19 Nov 2026",
    totalLkr: 140000,
    status: "Draft",
  },
];

export async function fetchQuotations(): Promise<QuotationRecord[]> {
  if (process.env.NEXT_PUBLIC_USE_MOCK_API === "true") {
    return MOCK_QUOTATIONS;
  }

  try {
    const res = await fetch(QUOTATIONS_ENDPOINT, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as QuotationRecord[];
    return Array.isArray(data) ? data : MOCK_QUOTATIONS;
  } catch {
    return MOCK_QUOTATIONS;
  }
}

export async function convertQuotationToOrder(
  quotationId: string
): Promise<void> {
  if (process.env.NEXT_PUBLIC_USE_MOCK_API === "true") {
    return;
  }

  const res = await fetch(
    `${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}/convert`,
    { method: "POST" }
  );
  if (!res.ok) {
    throw new Error(`Failed to convert quotation (${res.status})`);
  }
}