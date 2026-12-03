"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Badge, type BadgeTone } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";
import { Callout } from "@/shared/components/ui/Callout";
import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";
import { Icon } from "@/shared/components/ui/Icon";
import { SelectField, type SelectOption } from "@/shared/components/ui/SelectField";
import { TextField } from "@/shared/components/ui/TextField";

import {
  convertQuotationToOrder,
  fetchQuotations,
} from "../api/quotationsApi";
import type {
  QuotationRecord,
  QuotationStatus,
} from "../types/quotation.types";
import styles from "./QuotationsListView.module.css";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const CUSTOMERS_API = `${API_BASE}/api/customers`;

const DUPLICATE_ITEM_MESSAGE =
  "This item has already been added to this quotation.";

type ActiveTabMode = "QUOTATIONS" | "SALES_ORDERS";

type StockReservationStatus = "Reserved" | "Partial" | "Released";
type SalesOrderProgressStatus =
  | "Processing"
  | "Confirmed"
  | "Ready"
  | "Completed";

interface CustomerProfileInfo {
  id: string;
  customerCode: string;
  customerName: string;
  idOrBrNumber: string;
  segment: string;
  address: string;
  phoneNumbers: string[];
  email?: string;
}

interface SalesOrderRecord {
  id: string;
  orderNo: string;
  date: string;
  createdTime: string;
  isoDate: string;
  customerId: string;
  customerName: string;
  fromQuoteNo: string;
  fromQuoteId?: string;
  totalLkr: number;
  stockStatus: StockReservationStatus;
  orderStatus: SalesOrderProgressStatus;
  notes?: string;
  items?: Array<{
    product: string;
    speciesGrade: string;
    size: string;
    qtyM3: number;
    unitPriceLkr: number;
    totalLkr: number;
  }>;
}

interface PendingStatusChange {
  order: SalesOrderRecord;
  field: "stockStatus" | "orderStatus";
  nextValue: StockReservationStatus | SalesOrderProgressStatus;
}

const CUSTOMER_DIRECTORY: Record<string, CustomerProfileInfo> = {
  "CUS-001": {
    id: "CUS-001",
    customerCode: "CUS-001",
    customerName: "Green Wood Traders",
    idOrBrNumber: "BR-204918-W",
    segment: "Wholesaler",
    address: "No. 48, Main Street, Peliyagoda, Gampaha",
    phoneNumbers: ["+94 11 291 4402", "+94 77 412 8890"],
    email: "orders@greenwoodtraders.lk",
  },
  "CUS-002": {
    id: "CUS-002",
    customerCode: "CUS-002",
    customerName: "Oakwood Timber Co.",
    idOrBrNumber: "BR-982341-C",
    segment: "Commercial Timber Dealer",
    address: "No. 112, High Level Road, Maharagama, Colombo",
    phoneNumbers: ["+94 11 284 9105", "+94 71 803 5521"],
    email: "purchasing@oakwoodtimber.lk",
  },
  "CUS-003": {
    id: "CUS-003",
    customerCode: "CUS-003",
    customerName: "Northstar Furniture",
    idOrBrNumber: "BR-773810-M",
    segment: "Furniture Manufacturer",
    address: "No. 27, Industrial Estate, Moratuwa",
    phoneNumbers: ["+94 11 264 7720", "+94 76 590 3314"],
  },
  "CUS-004": {
    id: "CUS-004",
    customerCode: "CUS-004",
    customerName: "Evergreen Builders",
    idOrBrNumber: "BR-441092-C",
    segment: "Construction Contractor",
    address: "No. 89, Kandy Road, Kadawatha",
    phoneNumbers: ["+94 11 292 6188", "+94 77 934 1209"],
    email: "procurement@evergreenbuilders.lk",
  },
  "CUS-005": {
    id: "CUS-005",
    customerCode: "CUS-005",
    customerName: "Cedar Creek Supplies",
    idOrBrNumber: "BR-558190-W",
    segment: "Timber Supplier",
    address: "No. 14, Station Road, Veyangoda",
    phoneNumbers: ["+94 33 228 4019"],
  },
  "CUS-006": {
    id: "CUS-006",
    customerCode: "CUS-006",
    customerName: "Pinecrest Construction",
    idOrBrNumber: "BR-669014-C",
    segment: "Civil & Structural Builders",
    address: "No. 210, Galle Road, Ratmalana",
    phoneNumbers: ["+94 11 271 8430", "+94 70 319 7642"],
    email: "sites@pinecrestconstruction.lk",
  },
};

const INITIAL_SALES_ORDERS: SalesOrderRecord[] = [
  {
    id: "so-184",
    orderNo: "SO-2026-0184",
    date: "12 Nov 2026",
    createdTime: "10:15 AM",
    isoDate: "2026-11-12",
    customerId: "CUS-001",
    customerName: "Green Wood Traders",
    fromQuoteNo: "QUO-2026-0216",
    totalLkr: 199000,
    stockStatus: "Reserved",
    orderStatus: "Processing",
    notes: "Kiln-dried sawn timber packed for yard loading.",
  },
  {
    id: "so-183",
    orderNo: "SO-2026-0183",
    date: "11 Nov 2026",
    createdTime: "02:40 PM",
    isoDate: "2026-11-11",
    customerId: "CUS-004",
    customerName: "Evergreen Builders",
    fromQuoteNo: "QUO-2026-0215",
    totalLkr: 185000,
    stockStatus: "Reserved",
    orderStatus: "Confirmed",
  },
  {
    id: "so-182",
    orderNo: "SO-2026-0182",
    date: "10 Nov 2026",
    createdTime: "09:25 AM",
    isoDate: "2026-11-10",
    customerId: "CUS-003",
    customerName: "Northstar Furniture",
    fromQuoteNo: "QUO-2026-0214",
    totalLkr: 320000,
    stockStatus: "Partial",
    orderStatus: "Processing",
    notes: "Remaining 2.50 m³ arriving from seasoning shed.",
  },
  {
    id: "so-181",
    orderNo: "SO-2026-0181",
    date: "08 Nov 2026",
    createdTime: "04:05 PM",
    isoDate: "2026-11-08",
    customerId: "CUS-005",
    customerName: "Cedar Creek Supplies",
    fromQuoteNo: "QUO-2026-0213",
    totalLkr: 42500,
    stockStatus: "Reserved",
    orderStatus: "Ready",
  },
  {
    id: "so-180",
    orderNo: "SO-2026-0180",
    date: "07 Nov 2026",
    createdTime: "11:50 AM",
    isoDate: "2026-11-07",
    customerId: "CUS-002",
    customerName: "Oakwood Timber Co.",
    fromQuoteNo: "QUO-2026-0212",
    totalLkr: 510000,
    stockStatus: "Released",
    orderStatus: "Completed",
  },
];

const QUOTE_STATUS_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Status: All statuses" },
  { value: "Sent", label: "Sent" },
  { value: "Approved", label: "Approved" },
  { value: "Pending", label: "Pending" },
  { value: "Expired", label: "Expired" },
  { value: "Converted", label: "Converted" },
  { value: "Draft", label: "Draft" },
];

const ORDER_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Order Status: All" },
  { value: "Processing", label: "Processing" },
  { value: "Confirmed", label: "Confirmed" },
  { value: "Ready", label: "Ready" },
  { value: "Completed", label: "Completed" },
];

const DATE_RANGE_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Date Range: All dates" },
  { value: "LAST_7", label: "Last 7 days" },
  { value: "LAST_30", label: "Last 30 days" },
  { value: "THIS_MONTH", label: "This month" },
];

const STOCK_STATUS_CHOICES: StockReservationStatus[] = [
  "Reserved",
  "Partial",
  "Released",
];

const ORDER_STATUS_CHOICES: SalesOrderProgressStatus[] = [
  "Processing",
  "Confirmed",
  "Ready",
  "Completed",
];

interface CustomerOptionItem {
  id: string;
  customerCode: string;
  customerName: string;
  idOrBrNumber?: string;
  name?: string;
  brNumber?: string;
}

const FALLBACK_CUSTOMERS: CustomerOptionItem[] = [
  {
    id: "CUS-001",
    customerCode: "CUS-001",
    customerName: "Green Wood Traders",
    idOrBrNumber: "BR-204918-W",
  },
  {
    id: "CUS-002",
    customerCode: "CUS-002",
    customerName: "Oakwood Timber Co.",
    idOrBrNumber: "BR-982341-C",
  },
  {
    id: "CUS-003",
    customerCode: "CUS-003",
    customerName: "Northstar Furniture",
    idOrBrNumber: "BR-773810-M",
  },
  {
    id: "CUS-004",
    customerCode: "CUS-004",
    customerName: "Evergreen Builders",
    idOrBrNumber: "BR-441092-C",
  },
  {
    id: "CUS-005",
    customerCode: "CUS-005",
    customerName: "Cedar Creek Supplies",
    idOrBrNumber: "BR-558190-W",
  },
  {
    id: "CUS-006",
    customerCode: "CUS-006",
    customerName: "Pinecrest Construction",
    idOrBrNumber: "BR-669014-C",
  },
];

interface TimberVariant {
  id: string;
  productType: string;
  species: string;
  grade: string;
  size: string;
  availableQty: number;
  unitPrice: number;
}

const TIMBER_VARIANTS: TimberVariant[] = [
  {
    id: "VAR-1",
    productType: "Sawn Timber",
    species: "Teak",
    grade: "Grade A",
    size: "2 × 4 in",
    availableQty: 12.5,
    unitPrice: 45000,
  },
  {
    id: "VAR-2",
    productType: "Sawn Timber",
    species: "Mahogany",
    grade: "Grade B",
    size: "2 × 2 in",
    availableQty: 8.0,
    unitPrice: 32000,
  },
  {
    id: "VAR-3",
    productType: "Sawn Timber",
    species: "Jackwood",
    grade: "Grade A",
    size: "3 × 4 in",
    availableQty: 10.0,
    unitPrice: 38000,
  },
  {
    id: "VAR-4",
    productType: "Timber Beam",
    species: "Kumbuk",
    grade: "Grade A",
    size: "4 × 4 in",
    availableQty: 6.5,
    unitPrice: 35000,
  },
  {
    id: "VAR-5",
    productType: "Timber Plank",
    species: "Teak",
    grade: "Grade A",
    size: "1 × 8 in",
    availableQty: 9.0,
    unitPrice: 48000,
  },
  {
    id: "VAR-6",
    productType: "Timber Plank",
    species: "Mahogany",
    grade: "Grade A",
    size: "1 × 6 in",
    availableQty: 14.0,
    unitPrice: 34000,
  },
];

const PRODUCT_OPTIONS = Array.from(
  new Set(TIMBER_VARIANTS.map((v) => v.productType))
);
const SPECIES_OPTIONS = Array.from(
  new Set(TIMBER_VARIANTS.map((v) => v.species))
);
const GRADE_OPTIONS = Array.from(
  new Set(TIMBER_VARIANTS.map((v) => v.grade))
);
const SIZE_OPTIONS = Array.from(
  new Set(TIMBER_VARIANTS.map((v) => v.size))
);

interface QuoteItemRow {
  rowId: string;
  productType: string;
  species: string;
  grade: string;
  size: string;
  availableQty: number | null;
  qty: string;
  unitPrice: number | null;
}

interface QuotedLineDisplay {
  product: string;
  speciesGrade: string;
  size: string;
  qtyM3: number;
  unitPriceLkr: number;
  totalLkr: number;
}

interface StoredQuotationExtra extends QuotationRecord {
  createdTime?: string;
  referenceNote?: string;
  reserveStock?: boolean;
  previousStatusBeforeConvert?: QuotationStatus;
  items?: Array<{
    productType?: string;
    species?: string;
    grade?: string;
    size?: string;
    qty?: number;
    unitPrice?: number;
    lineTotal?: number;
  }>;
}

function getFallbackQuoteTime(quoteNo: string): string {
  const digits = parseInt(quoteNo.replace(/\D/g, ""), 10) || 216;
  const hour24 = 8 + (digits % 9);
  const minute = (digits * 7) % 60;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function getCurrentFormattedTime(): string {
  const now = new Date();
  return now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function createEmptyItemRow(seq: number): QuoteItemRow {
  return {
    rowId: `quote-row-${seq}`,
    productType: "",
    species: "",
    grade: "",
    size: "",
    availableQty: null,
    qty: "",
    unitPrice: null,
  };
}

function buildItemSignature(row: {
  productType: string;
  species: string;
  grade: string;
  size: string;
}): string {
  return [
    row.productType.trim().toLowerCase(),
    row.species.trim().toLowerCase(),
    row.grade.trim().toLowerCase(),
    row.size.trim().toLowerCase(),
  ].join("|");
}

function hasAnyItemSpec(row: {
  productType: string;
  species: string;
  grade: string;
  size: string;
}): boolean {
  return Boolean(
    row.productType.trim() ||
      row.species.trim() ||
      row.grade.trim() ||
      row.size.trim()
  );
}

function findDuplicateItem(
  rows: QuoteItemRow[],
  targetRowId: string,
  candidate: {
    productType: string;
    species: string;
    grade: string;
    size: string;
  }
): boolean {
  if (!hasAnyItemSpec(candidate)) return false;
  const candidateSig = buildItemSignature(candidate);
  return rows.some(
    (r) =>
      r.rowId !== targetRowId &&
      hasAnyItemSpec(r) &&
      buildItemSignature(r) === candidateSig
  );
}

function resolveVariantDetails(nextFields: {
  productType: string;
  species: string;
  grade: string;
  size: string;
}): { availableQty: number | null; unitPrice: number | null } {
  const { productType, species, grade, size } = nextFields;
  if (!productType && !species && !grade && !size) {
    return { availableQty: null, unitPrice: null };
  }

  const exactMatch = TIMBER_VARIANTS.find(
    (v) =>
      (!productType ||
        v.productType.toLowerCase() === productType.toLowerCase()) &&
      (!species || v.species.toLowerCase() === species.toLowerCase()) &&
      (!grade || v.grade.toLowerCase() === grade.toLowerCase()) &&
      (!size || v.size.toLowerCase() === size.toLowerCase())
  );

  if (exactMatch) {
    return {
      availableQty: exactMatch.availableQty,
      unitPrice: exactMatch.unitPrice,
    };
  }

  const partialMatch = TIMBER_VARIANTS.find(
    (v) =>
      (productType &&
        v.productType.toLowerCase() === productType.toLowerCase()) ||
      (species && v.species.toLowerCase() === species.toLowerCase())
  );

  if (partialMatch) {
    return {
      availableQty: partialMatch.availableQty,
      unitPrice: partialMatch.unitPrice,
    };
  }

  return { availableQty: 10.0, unitPrice: 35000 };
}

interface SearchableSelectProps<T> {
  value: string;
  onChange: (nextVal: string) => void;
  options: T[];
  placeholder: string;
  getOptionValue: (option: T) => string;
  getOptionLabel: (option: T) => string;
  getOptionSubLabel?: (option: T) => string;
  compact?: boolean;
}

function SearchableSelect<T>({
  value,
  onChange,
  options,
  placeholder,
  getOptionValue,
  getOptionLabel,
  getOptionSubLabel,
  compact = false,
}: SearchableSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = useMemo(() => {
    return options.find((opt) => String(getOptionValue(opt)) === String(value));
  }, [options, value, getOptionValue]);

  const displayText = open
    ? query
    : selectedOption
      ? getOptionLabel(selectedOption)
      : query;

  const updateMenuPosition = useCallback(() => {
    const anchor = inputRef.current ?? containerRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 200);
    const clampedLeft = Math.min(
      Math.max(rect.left, 8),
      Math.max(8, window.innerWidth - menuWidth - 8)
    );
    setMenuStyle({
      top: `${rect.bottom + 4}px`,
      left: `${clampedLeft}px`,
      width: `${menuWidth}px`,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handleScrollOrResize = () => {
      updateMenuPosition();
    };

    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inContainer = containerRef.current?.contains(target) ?? false;
      const inMenu = menuRef.current?.contains(target) ?? false;
      if (!inContainer && !inMenu) {
        setOpen(false);
        setQuery(selectedOption ? getOptionLabel(selectedOption) : "");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [selectedOption, getOptionLabel]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const selectedLabel = selectedOption
      ? getOptionLabel(selectedOption).toLowerCase()
      : "";
    if (!q || q === selectedLabel) return options;

    return options.filter((opt) => {
      const label = String(getOptionLabel(opt) || "").toLowerCase();
      const val = String(getOptionValue(opt) || "").toLowerCase();
      const sub = getOptionSubLabel
        ? String(getOptionSubLabel(opt) || "").toLowerCase()
        : "";
      return label.includes(q) || val.includes(q) || sub.includes(q);
    });
  }, [
    options,
    query,
    selectedOption,
    getOptionLabel,
    getOptionValue,
    getOptionSubLabel,
  ]);

  return (
    <div
      ref={containerRef}
      className={`${styles.quoteComboWrap} ${
        compact ? styles.quoteComboCompact : ""
      }`}
    >
      <input
        ref={inputRef}
        type="text"
        className={styles.quoteComboInput}
        placeholder={placeholder}
        value={displayText}
        onFocus={() => {
          setQuery(selectedOption ? getOptionLabel(selectedOption) : "");
          updateMenuPosition();
          setOpen(true);
        }}
        onChange={(e) => {
          const nextText = e.target.value;
          setQuery(nextText);
          updateMenuPosition();
          setOpen(true);
          if (!nextText.trim()) {
            onChange("");
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="Toggle options"
        className={styles.quoteComboArrow}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => {
            const next = !prev;
            if (next) updateMenuPosition();
            return next;
          });
        }}
      >
        ▾
      </button>

      {open && menuStyle && (
        <div
          ref={menuRef}
          style={menuStyle}
          className={styles.quoteComboMenuFixed}
        >
          {filteredOptions.length === 0 ? (
            <div className={styles.quoteComboEmpty}>No matching options</div>
          ) : (
            filteredOptions.map((opt) => {
              const optVal = String(getOptionValue(opt));
              const optLabel = getOptionLabel(opt);
              const optSub = getOptionSubLabel ? getOptionSubLabel(opt) : "";
              const isSelected = String(value) === optVal;

              return (
                <button
                  key={optVal}
                  type="button"
                  className={`${styles.quoteComboOption} ${
                    isSelected ? styles.isSelected : ""
                  }`}
                  onClick={() => {
                    onChange(optVal);
                    setQuery(optLabel);
                    setOpen(false);
                  }}
                >
                  <span>{optLabel}</span>
                  {optSub && (
                    <span className={styles.quoteComboSub}>{optSub}</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function formatAmountLkr(value: number): string {
  return Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDisplayDate(isoStr: string): string {
  if (!isoStr) return "-";
  const d = new Date(`${isoStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function parseDisplayDateToIso(displayDate: string): string {
  if (!displayDate) return "2026-11-16";
  if (/^\d{4}-\d{2}-\d{2}$/.test(displayDate)) return displayDate;
  const parsed = new Date(displayDate);
  if (Number.isNaN(parsed.getTime())) return "2026-11-16";
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, "0");
  const dd = String(parsed.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getQuoteStatusBadgeTone(status: QuotationStatus): BadgeTone {
  switch (status) {
    case "Approved":
    case "Converted":
      return "ok";
    case "Sent":
    case "Pending":
      return "warn";
    case "Expired":
      return "crit";
    case "Draft":
    default:
      return "neutral";
  }
}

function getStockBadgeTone(status: StockReservationStatus): BadgeTone {
  switch (status) {
    case "Reserved":
      return "ok";
    case "Partial":
      return "warn";
    case "Released":
    default:
      return "neutral";
  }
}

function getOrderBadgeTone(status: SalesOrderProgressStatus): BadgeTone {
  switch (status) {
    case "Completed":
    case "Ready":
      return "ok";
    case "Confirmed":
      return "warn";
    case "Processing":
    default:
      return "neutral";
  }
}

function getCustomerResponseLabel(status: QuotationStatus): string {
  switch (status) {
    case "Approved":
    case "Converted":
      return "Approved by Customer";
    case "Expired":
      return "Validity Expired";
    case "Draft":
      return "Draft (Not Sent)";
    case "Sent":
    case "Pending":
    default:
      return "Awaiting Approval";
  }
}

function getCustomerInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildDetailLineItems(
  quote: QuotationRecord,
  storedExtra?: StoredQuotationExtra
): QuotedLineDisplay[] {
  if (storedExtra?.items && storedExtra.items.length > 0) {
    return storedExtra.items.map((item) => {
      const qtyM3 = Number(item.qty || 0);
      const unitPriceLkr = Number(item.unitPrice || 0);
      const totalLkr =
        item.lineTotal !== undefined
          ? Number(item.lineTotal)
          : qtyM3 * unitPriceLkr;
      const specParts = [item.species, item.grade].filter(
        (v) => v && v !== "-"
      );
      return {
        product: item.productType || "Sawn Timber",
        speciesGrade:
          specParts.length > 0 ? specParts.join(" / ") : "Teak / Grade A",
        size: item.size && item.size !== "-" ? item.size : "2 × 4 in",
        qtyM3,
        unitPriceLkr,
        totalLkr,
      };
    });
  }

  return [
    {
      product: "Sawn Timber",
      speciesGrade: "Teak / Grade A",
      size: "2 × 4 in",
      qtyM3: 3.0,
      unitPriceLkr: 45000,
      totalLkr: 135000,
    },
    {
      product: "Sawn Timber",
      speciesGrade: "Mahogany / Grade B",
      size: "2 × 2 in",
      qtyM3: 2.0,
      unitPriceLkr: 32000,
      totalLkr: 64000,
    },
  ];
}

function buildEditableRowsFromQuote(
  quote: QuotationRecord,
  storedExtra?: StoredQuotationExtra
): QuoteItemRow[] {
  if (storedExtra?.items && storedExtra.items.length > 0) {
    return storedExtra.items.map((item, idx) => {
      const productType = item.productType || "Sawn Timber";
      const species = item.species && item.species !== "-" ? item.species : "Teak";
      const grade = item.grade && item.grade !== "-" ? item.grade : "Grade A";
      const size = item.size && item.size !== "-" ? item.size : "2 × 4 in";
      const resolved = resolveVariantDetails({
        productType,
        species,
        grade,
        size,
      });
      return {
        rowId: `edit-row-${quote.id}-${idx + 1}`,
        productType,
        species,
        grade,
        size,
        availableQty: resolved.availableQty,
        qty: item.qty !== undefined ? String(item.qty) : "1",
        unitPrice:
          item.unitPrice !== undefined ? Number(item.unitPrice) : resolved.unitPrice,
      };
    });
  }

  return [
    {
      rowId: `edit-row-${quote.id}-1`,
      productType: "Sawn Timber",
      species: "Teak",
      grade: "Grade A",
      size: "2 × 4 in",
      availableQty: 12.5,
      qty: "3",
      unitPrice: 45000,
    },
  ];
}

export function QuotationsListView({
  basePath = "/sales/quotations-orders",
}: {
  basePath?: string;
}) {
  void basePath;

  const [activeTab, setActiveTab] = useState<ActiveTabMode>("QUOTATIONS");
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [salesOrders, setSalesOrders] =
    useState<SalesOrderRecord[]>(INITIAL_SALES_ORDERS);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(
    null
  );

  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateRange, setDateRange] = useState("ALL");
  const [bannerMsg, setBannerMsg] = useState("");

  // Convert / Undo confirmation dialog state
  const [convertTarget, setConvertTarget] = useState<QuotationRecord | null>(
    null
  );
  const [undoTarget, setUndoTarget] = useState<QuotationRecord | null>(null);

  // Sales Order status change confirmation state
  const [pendingStatusChange, setPendingStatusChange] =
    useState<PendingStatusChange | null>(null);

  // Sales Order Details modal state
  const [viewOrderTarget, setViewOrderTarget] =
    useState<SalesOrderRecord | null>(null);

  // Quotation Details modal state
  const [viewQuoteTarget, setViewQuoteTarget] =
    useState<QuotationRecord | null>(null);
  const [storedExtrasById, setStoredExtrasById] = useState<
    Record<string, StoredQuotationExtra>
  >({});

  // Create / Edit Quotation modal state
  const [editorMode, setEditorMode] = useState<"CREATE" | "EDIT" | null>(null);
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [customers, setCustomers] =
    useState<CustomerOptionItem[]>(FALLBACK_CUSTOMERS);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [quotationDate, setQuotationDate] = useState("2026-12-01");
  const [validUntil, setValidUntil] = useState("2026-12-15");
  const [referenceNote, setReferenceNote] = useState("");
  const [items, setItems] = useState<QuoteItemRow[]>([createEmptyItemRow(1)]);
  const [nextRowSeq, setNextRowSeq] = useState(2);
  const [reserveStock, setReserveStock] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchQuotations().then((items) => {
      if (!active) return;
      setQuotations(items);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(CUSTOMERS_API, { cache: "no-store" });
        if (!res.ok) return;
        const data: unknown = await res.json();
        if (active && Array.isArray(data) && data.length > 0) {
          setCustomers(data as CustomerOptionItem[]);
        }
      } catch {
        // Keep fallback directory when API is offline
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const resolveCustomerProfile = useCallback(
    (customerId?: string, customerName?: string): CustomerProfileInfo => {
      const cleanId = (customerId || "").trim();
      const cleanName = (customerName || "").trim().toLowerCase();

      if (cleanId && CUSTOMER_DIRECTORY[cleanId.toUpperCase()]) {
        return CUSTOMER_DIRECTORY[cleanId.toUpperCase()];
      }

      if (cleanName) {
        const byName = Object.values(CUSTOMER_DIRECTORY).find(
          (c) => c.customerName.toLowerCase() === cleanName
        );
        if (byName) return byName;
      }

      const dynamicMatch = customers.find(
        (c) =>
          (cleanId &&
            String(c.id ?? c.customerCode ?? "").toLowerCase() ===
              cleanId.toLowerCase()) ||
          (cleanName &&
            (c.customerName || c.name || "").toLowerCase() === cleanName)
      );

      return {
        id: cleanId || "CUS-GEN",
        customerCode: dynamicMatch?.customerCode || cleanId || "CUS-GEN",
        customerName:
          dynamicMatch?.customerName ||
          dynamicMatch?.name ||
          customerName ||
          "Customer",
        idOrBrNumber:
          dynamicMatch?.idOrBrNumber || dynamicMatch?.brNumber || "BR-884120-C",
        segment: "Registered Timber Client",
        address: "No. 64, Colombo Road, Kurunegala",
        phoneNumbers: ["+94 37 222 8910", "+94 77 654 3210"],
        email: "accounts@customer-timber.lk",
      };
    },
    [customers]
  );

  const handleSwitchTab = (nextTab: ActiveTabMode) => {
    setActiveTab(nextTab);
    setSearchQuery("");
    setStatusFilter("ALL");
    setDateRange("ALL");
  };

  const quoteMetrics = useMemo(() => {
    return {
      total: quotations.length,
      pending: quotations.filter(
        (q) => q.status === "Pending" || q.status === "Sent"
      ).length,
      approved: quotations.filter((q) => q.status === "Approved").length,
      expired: quotations.filter((q) => q.status === "Expired").length,
    };
  }, [quotations]);

  const orderMetrics = useMemo(() => {
    return {
      openOrders: salesOrders.filter((o) => o.orderStatus !== "Completed")
        .length,
      processing: salesOrders.filter((o) => o.orderStatus === "Processing")
        .length,
      readyForDispatch: salesOrders.filter((o) => o.orderStatus === "Ready")
        .length,
    };
  }, [salesOrders]);

  const filteredQuotations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return quotations.filter((q) => {
      const matchesSearch =
        !query ||
        q.quoteNo.toLowerCase().includes(query) ||
        q.customerName.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || q.status === statusFilter;

      let matchesDate = true;
      if (dateRange === "THIS_MONTH") {
        matchesDate = q.isoDate.startsWith("2026-11");
      } else if (dateRange === "LAST_7") {
        matchesDate = q.isoDate >= "2026-11-10";
      } else if (dateRange === "LAST_30") {
        matchesDate = q.isoDate >= "2026-10-18";
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [quotations, searchQuery, statusFilter, dateRange]);

  const filteredSalesOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return salesOrders.filter((o) => {
      const matchesSearch =
        !query ||
        o.orderNo.toLowerCase().includes(query) ||
        o.customerName.toLowerCase().includes(query) ||
        o.fromQuoteNo.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || o.orderStatus === statusFilter;

      let matchesDate = true;
      if (dateRange === "THIS_MONTH") {
        matchesDate = o.isoDate.startsWith("2026-11");
      } else if (dateRange === "LAST_7") {
        matchesDate = o.isoDate >= "2026-11-10";
      } else if (dateRange === "LAST_30") {
        matchesDate = o.isoDate >= "2026-10-18";
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [salesOrders, searchQuery, statusFilter, dateRange]);

  const viewQuoteExtra = viewQuoteTarget
    ? storedExtrasById[viewQuoteTarget.id]
    : undefined;

  const viewQuoteCreatedTime = useMemo(() => {
    if (!viewQuoteTarget) return "10:00 AM";
    return (
      viewQuoteExtra?.createdTime || getFallbackQuoteTime(viewQuoteTarget.quoteNo)
    );
  }, [viewQuoteTarget, viewQuoteExtra]);

  const viewQuoteCustomerProfile = useMemo<CustomerProfileInfo>(() => {
    if (!viewQuoteTarget) {
      return resolveCustomerProfile("CUS-001", "Customer");
    }
    return resolveCustomerProfile(
      viewQuoteTarget.customerId,
      viewQuoteTarget.customerName
    );
  }, [viewQuoteTarget, resolveCustomerProfile]);

  const viewQuoteLineItems = useMemo(() => {
    if (!viewQuoteTarget) return [];
    return buildDetailLineItems(viewQuoteTarget, viewQuoteExtra);
  }, [viewQuoteTarget, viewQuoteExtra]);

  const viewQuoteReservedQty = useMemo(() => {
    return viewQuoteLineItems.reduce((sum, item) => sum + item.qtyM3, 0);
  }, [viewQuoteLineItems]);

  const linkedOrderForViewedQuote = useMemo(() => {
    if (!viewQuoteTarget) return null;
    return (
      salesOrders.find(
        (o) =>
          o.fromQuoteNo === viewQuoteTarget.quoteNo ||
          o.fromQuoteId === viewQuoteTarget.id
      ) ?? null
    );
  }, [viewQuoteTarget, salesOrders]);

  const viewedOrderCustomerProfile = useMemo<CustomerProfileInfo>(() => {
    if (!viewOrderTarget) {
      return resolveCustomerProfile("CUS-001", "Customer");
    }
    return resolveCustomerProfile(
      viewOrderTarget.customerId,
      viewOrderTarget.customerName
    );
  }, [viewOrderTarget, resolveCustomerProfile]);

  const viewedOrderLineItems = useMemo<QuotedLineDisplay[]>(() => {
    if (!viewOrderTarget) return [];
    if (viewOrderTarget.items && viewOrderTarget.items.length > 0) {
      return viewOrderTarget.items;
    }
    const matchingQuote = quotations.find(
      (q) => q.quoteNo === viewOrderTarget.fromQuoteNo
    );
    if (matchingQuote) {
      return buildDetailLineItems(
        matchingQuote,
        storedExtrasById[matchingQuote.id]
      );
    }
    return [
      {
        product: "Sawn Timber",
        speciesGrade: "Teak / Grade A",
        size: "2 × 4 in",
        qtyM3: 3.0,
        unitPriceLkr: 45000,
        totalLkr: 135000,
      },
      {
        product: "Sawn Timber",
        speciesGrade: "Mahogany / Grade B",
        size: "2 × 2 in",
        qtyM3: 2.0,
        unitPriceLkr: 32000,
        totalLkr: 64000,
      },
    ];
  }, [viewOrderTarget, quotations, storedExtrasById]);

  const handleDownloadQuotationDocument = (quote: QuotationRecord) => {
    const extra = storedExtrasById[quote.id];
    const createdAtTime =
      extra?.createdTime || getFallbackQuoteTime(quote.quoteNo);
    const customerInfo = resolveCustomerProfile(
      quote.customerId,
      quote.customerName
    );
    const lines = buildDetailLineItems(quote, extra);

    const docRows = [
      ["Document Type", "Quotation Document"],
      ["Quotation No.", quote.quoteNo],
      ["Status", quote.status],
      ["Created Date", quote.date],
      ["Created Time", createdAtTime],
      ["Valid Until", quote.validUntil],
      ["Customer Name", customerInfo.customerName],
      ["Customer ID", customerInfo.customerCode],
      ["ID / BR Number", customerInfo.idOrBrNumber],
      ["Address", customerInfo.address],
      ["Phone Numbers", customerInfo.phoneNumbers.join(" / ")],
      ["Email", customerInfo.email || "Not provided"],
      ["Total Amount (LKR)", formatAmountLkr(quote.totalLkr)],
      [],
      [
        "Product",
        "Species / Grade",
        "Size",
        "Qty (m³)",
        "Unit Price (LKR)",
        "Total (LKR)",
      ],
      ...lines.map((l) => [
        l.product,
        l.speciesGrade,
        l.size,
        l.qtyM3.toFixed(2),
        formatAmountLkr(l.unitPriceLkr),
        formatAmountLkr(l.totalLkr),
      ]),
    ];

    const content = docRows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${quote.quoteNo}-document.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setBannerMsg(`Downloaded quotation document for ${quote.quoteNo}.`);
  };

  const handleDownloadSalesOrderDocument = (order: SalesOrderRecord) => {
    const customerInfo = resolveCustomerProfile(
      order.customerId,
      order.customerName
    );
    const docRows = [
      ["Document Type", "Sales Order Document"],
      ["Order No.", order.orderNo],
      ["From Quote", order.fromQuoteNo],
      ["Order Date", order.date],
      ["Created Time", order.createdTime],
      ["Stock Status", order.stockStatus],
      ["Order Status", order.orderStatus],
      ["Customer Name", customerInfo.customerName],
      ["Customer ID", customerInfo.customerCode],
      ["ID / BR Number", customerInfo.idOrBrNumber],
      ["Address", customerInfo.address],
      ["Phone Numbers", customerInfo.phoneNumbers.join(" / ")],
      ["Email", customerInfo.email || "Not provided"],
      ["Total Amount (LKR)", formatAmountLkr(order.totalLkr)],
    ];

    const content = docRows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${order.orderNo}-document.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setBannerMsg(`Downloaded sales order document for ${order.orderNo}.`);
  };

  const handleSendQuotationToCustomer = (quote: QuotationRecord) => {
    setBannerMsg(`Quotation ${quote.quoteNo} sent to ${quote.customerName}.`);
  };

  const subtotal = useMemo(() => {
    return items.reduce((sum, row) => {
      const qty = Number(row.qty || 0);
      const price = Number(row.unitPrice || 0);
      return sum + qty * price;
    }, 0);
  }, [items]);

  const discountOrTaxAmount = 0;
  const grandTotal = useMemo(() => {
    return Math.max(subtotal + discountOrTaxAmount, 0);
  }, [subtotal, discountOrTaxAmount]);

  const handleOpenCreateModal = () => {
    setErrorMsg("");
    setSubmitting(false);
    setEditorMode("CREATE");
    setEditingQuoteId(null);
    setSelectedCustomerId("");
    setQuotationDate("2026-12-01");
    setValidUntil("2026-12-15");
    setReferenceNote("");
    setItems([createEmptyItemRow(1)]);
    setNextRowSeq(2);
    setReserveStock(true);
  };

  const handleOpenEditModal = (quote: QuotationRecord) => {
    const extra = storedExtrasById[quote.id];
    const matchedCustomer = customers.find(
      (c) =>
        String(c.id ?? c.customerCode ?? "") === String(quote.customerId) ||
        (c.customerName || c.name || "").toLowerCase() ===
          quote.customerName.toLowerCase()
    );

    setErrorMsg("");
    setSubmitting(false);
    setEditorMode("EDIT");
    setEditingQuoteId(quote.id);
    setSelectedCustomerId(
      matchedCustomer
        ? String(matchedCustomer.id ?? matchedCustomer.customerCode ?? "")
        : quote.customerId || "CUS-001"
    );
    setQuotationDate(parseDisplayDateToIso(quote.isoDate || quote.date));
    setValidUntil(parseDisplayDateToIso(quote.validUntil));
    setReferenceNote(extra?.referenceNote ?? "");
    const editableRows = buildEditableRowsFromQuote(quote, extra);
    setItems(editableRows);
    setNextRowSeq(editableRows.length + 1);
    setReserveStock(extra?.reserveStock ?? true);
  };

  const updateItemField = (
    rowId: string,
    fieldName: "productType" | "species" | "grade" | "size",
    fieldValue: string
  ) => {
    setItems((prev) => {
      const nextRows = prev.map((row) => {
        if (row.rowId !== rowId) return row;
        const updatedFields = { ...row, [fieldName]: fieldValue };
        const resolved = resolveVariantDetails(updatedFields);

        let nextQty = row.qty;
        if (
          resolved.availableQty !== null &&
          row.qty !== "" &&
          Number(row.qty) > resolved.availableQty
        ) {
          nextQty = String(resolved.availableQty);
        }

        return {
          ...updatedFields,
          availableQty: resolved.availableQty,
          unitPrice: resolved.unitPrice,
          qty: nextQty,
        };
      });

      const changedRow = nextRows.find((r) => r.rowId === rowId);
      if (changedRow && findDuplicateItem(nextRows, rowId, changedRow)) {
        setErrorMsg(DUPLICATE_ITEM_MESSAGE);
      } else if (errorMsg === DUPLICATE_ITEM_MESSAGE) {
        setErrorMsg("");
      }

      return nextRows;
    });
  };

  const handleQtyChange = (rowId: string, rawVal: string) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        if (rawVal === "") {
          return { ...row, qty: "" };
        }
        const parsed = parseFloat(rawVal);
        if (Number.isNaN(parsed) || parsed < 0) {
          return { ...row, qty: "0" };
        }
        const maxCap =
          row.availableQty !== null && row.availableQty !== undefined
            ? Number(row.availableQty)
            : parsed;
        const safeQty = Math.min(parsed, maxCap);
        return { ...row, qty: String(safeQty) };
      })
    );
  };

  const handleAddItem = () => {
    setItems((prev) => {
      const newRow = createEmptyItemRow(nextRowSeq);
      return [...prev, newRow];
    });
    setNextRowSeq((n) => n + 1);
  };

  const handleRemoveItem = (rowId: string) => {
    setItems((prev) => {
      const remaining =
        prev.length > 1
          ? prev.filter((r) => r.rowId !== rowId)
          : [createEmptyItemRow(nextRowSeq)];
      if (prev.length <= 1) {
        setNextRowSeq((n) => n + 1);
      }

      const stillHasDuplicate = remaining.some((r) =>
        findDuplicateItem(remaining, r.rowId, r)
      );
      if (!stillHasDuplicate && errorMsg === DUPLICATE_ITEM_MESSAGE) {
        setErrorMsg("");
      }
      return remaining;
    });
  };

  const persistQuotation = (statusValue: "Draft" | "Sent") => {
    setErrorMsg("");

    if (!selectedCustomerId) {
      setErrorMsg("Please select a Customer before saving the quotation.");
      return;
    }
    if (!quotationDate || !validUntil) {
      setErrorMsg("Quotation Date and Valid Until fields are required.");
      return;
    }
    if (validUntil < quotationDate) {
      setErrorMsg("Valid Until date cannot be earlier than Quotation Date.");
      return;
    }

    const hasDuplicateSpec = items.some((r) =>
      findDuplicateItem(items, r.rowId, r)
    );
    if (hasDuplicateSpec) {
      setErrorMsg(DUPLICATE_ITEM_MESSAGE);
      return;
    }

    const validItems = items.filter(
      (r) =>
        (r.productType || r.species || r.grade || r.size) &&
        Number(r.qty || 0) > 0
    );

    if (validItems.length === 0) {
      setErrorMsg(
        "Please select a timber item/details and enter a quantity (m³) greater than 0."
      );
      return;
    }

    setSubmitting(true);

    const matchedCustomer = customers.find(
      (c) => String(c.id ?? c.customerCode ?? "") === String(selectedCustomerId)
    );
    const customerName =
      matchedCustomer?.customerName ||
      matchedCustomer?.name ||
      selectedCustomerId;

    const mappedItems = validItems.map((r) => ({
      productType: r.productType || "Timber Item",
      species: r.species || "-",
      grade: r.grade || "-",
      size: r.size || "-",
      qty: Number(r.qty || 0),
      unitPrice: Number(r.unitPrice || 0),
      lineTotal: Number(r.qty || 0) * Number(r.unitPrice || 0),
    }));

    const nowTime = getCurrentFormattedTime();

    if (editorMode === "EDIT" && editingQuoteId) {
      const existingQuote = quotations.find((q) => q.id === editingQuoteId);
      const existingExtra = storedExtrasById[editingQuoteId];
      const updatedQuote: QuotationRecord = {
        id: editingQuoteId,
        quoteNo: existingQuote?.quoteNo || "QUO-2026-0216",
        customerId: selectedCustomerId,
        customerName,
        date: formatDisplayDate(quotationDate),
        isoDate: quotationDate,
        validUntil: formatDisplayDate(validUntil),
        totalLkr: grandTotal > 0 ? grandTotal : existingQuote?.totalLkr || 0,
        status:
          existingQuote?.status === "Converted" ? "Converted" : statusValue,
      };

      const extraPayload: StoredQuotationExtra = {
        ...existingExtra,
        ...updatedQuote,
        createdTime:
          existingExtra?.createdTime ||
          getFallbackQuoteTime(updatedQuote.quoteNo),
        referenceNote: referenceNote.trim(),
        reserveStock,
        items: mappedItems,
      };

      setStoredExtrasById((prev) => ({
        ...prev,
        [updatedQuote.id]: extraPayload,
      }));
      setQuotations((prev) =>
        prev.map((q) => (q.id === editingQuoteId ? updatedQuote : q))
      );
      setViewQuoteTarget((prev) =>
        prev && prev.id === editingQuoteId ? updatedQuote : prev
      );
      setBannerMsg(`Quotation ${updatedQuote.quoteNo} updated successfully.`);
      setSubmitting(false);
      setEditorMode(null);
      setEditingQuoteId(null);
      return;
    }

    const seqDigits = String(217 + quotations.length).padStart(4, "0");
    const newQuote: QuotationRecord = {
      id: `q-${Date.now()}`,
      quoteNo: `QUO-2026-${seqDigits}`,
      customerId: selectedCustomerId,
      customerName,
      date: formatDisplayDate(quotationDate),
      isoDate: quotationDate,
      validUntil: formatDisplayDate(validUntil),
      totalLkr: grandTotal,
      status: statusValue,
    };

    const extraPayload: StoredQuotationExtra = {
      ...newQuote,
      createdTime: nowTime,
      referenceNote: referenceNote.trim(),
      reserveStock,
      items: mappedItems,
    };

    try {
      const existingRaw = window.localStorage.getItem("timber_quotations");
      const existingList: unknown = existingRaw ? JSON.parse(existingRaw) : [];
      const updatedList = [
        extraPayload,
        ...(Array.isArray(existingList) ? existingList : []),
      ];
      window.localStorage.setItem(
        "timber_quotations",
        JSON.stringify(updatedList)
      );
    } catch {
      // Ignore storage quota errors
    }

    setStoredExtrasById((prev) => ({ ...prev, [newQuote.id]: extraPayload }));
    setQuotations((prev) => [newQuote, ...prev]);
    setBannerMsg(
      `Quotation ${newQuote.quoteNo} (${statusValue}) saved for ${customerName} at ${nowTime}.`
    );
    setSubmitting(false);
    setEditorMode(null);
  };

  const handleExportCsv = () => {
    if (activeTab === "SALES_ORDERS") {
      const rows = [
        [
          "Order No.",
          "Date",
          "Created Time",
          "Customer",
          "From Quote",
          "Total (LKR)",
          "Stock Status",
          "Order Status",
        ],
        ...filteredSalesOrders.map((o) => [
          o.orderNo,
          o.date,
          o.createdTime,
          o.customerName,
          o.fromQuoteNo,
          formatAmountLkr(o.totalLkr),
          o.stockStatus,
          o.orderStatus,
        ]),
      ];

      const csv = rows
        .map((row) =>
          row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
        )
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "sales-orders-list.csv";
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    const rows = [
      [
        "Quote No.",
        "Date",
        "Created Time",
        "Customer",
        "Valid Until",
        "Total (LKR)",
        "Status",
      ],
      ...filteredQuotations.map((q) => [
        q.quoteNo,
        q.date,
        storedExtrasById[q.id]?.createdTime || getFallbackQuoteTime(q.quoteNo),
        q.customerName,
        q.validUntil,
        formatAmountLkr(q.totalLkr),
        q.status,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "quotations-list.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmConvert = async () => {
    if (!convertTarget) return;
    await convertQuotationToOrder(convertTarget.id);

    const nextSeq = 185 + salesOrders.length;
    const generatedOrderNo = `SO-2026-${String(nextSeq).padStart(4, "0")}`;
    const newOrderId = `so-${Date.now()}`;
    const quoteLines = buildDetailLineItems(
      convertTarget,
      storedExtrasById[convertTarget.id]
    );
    const createdAtTime = getCurrentFormattedTime();

    const createdOrder: SalesOrderRecord = {
      id: newOrderId,
      orderNo: generatedOrderNo,
      date: formatDisplayDate("2026-12-01"),
      createdTime: createdAtTime,
      isoDate: "2026-12-01",
      customerId: convertTarget.customerId || "CUS-001",
      customerName: convertTarget.customerName,
      fromQuoteNo: convertTarget.quoteNo,
      fromQuoteId: convertTarget.id,
      totalLkr: convertTarget.totalLkr,
      stockStatus: "Reserved",
      orderStatus: "Confirmed",
      notes: `Converted from quotation ${convertTarget.quoteNo} at ${createdAtTime}.`,
      items: quoteLines,
    };

    setStoredExtrasById((prev) => {
      const currentExtra = prev[convertTarget.id] ?? {};
      return {
        ...prev,
        [convertTarget.id]: {
          ...currentExtra,
          ...convertTarget,
          createdTime:
            currentExtra.createdTime ||
            getFallbackQuoteTime(convertTarget.quoteNo),
          previousStatusBeforeConvert:
            currentExtra.previousStatusBeforeConvert ??
            (convertTarget.status === "Converted"
              ? "Approved"
              : convertTarget.status),
          status: "Converted",
        },
      };
    });

    setQuotations((prev) =>
      prev.map((item) =>
        item.id === convertTarget.id ? { ...item, status: "Converted" } : item
      )
    );
    setViewQuoteTarget((prev) =>
      prev && prev.id === convertTarget.id
        ? { ...prev, status: "Converted" }
        : prev
    );
    setSalesOrders((prev) => [createdOrder, ...prev]);
    setHighlightedOrderId(newOrderId);
    setBannerMsg(
      `Quotation ${convertTarget.quoteNo} converted to Sales Order ${generatedOrderNo} at ${createdAtTime}.`
    );
    setConvertTarget(null);
  };

  const handleConfirmUndoConvert = () => {
    if (!undoTarget) return;

    const extra = storedExtrasById[undoTarget.id];
    const restoredStatus: QuotationStatus =
      extra?.previousStatusBeforeConvert &&
      extra.previousStatusBeforeConvert !== "Converted"
        ? extra.previousStatusBeforeConvert
        : "Approved";

    setSalesOrders((prev) =>
      prev.filter(
        (o) =>
          o.fromQuoteId !== undoTarget.id && o.fromQuoteNo !== undoTarget.quoteNo
      )
    );
    setQuotations((prev) =>
      prev.map((q) =>
        q.id === undoTarget.id ? { ...q, status: restoredStatus } : q
      )
    );
    setViewQuoteTarget((prev) =>
      prev && prev.id === undoTarget.id
        ? { ...prev, status: restoredStatus }
        : prev
    );
    setBannerMsg(
      `Conversion undone for ${undoTarget.quoteNo}. Status restored to ${restoredStatus}.`
    );
    setUndoTarget(null);
  };

  const handleConfirmStatusChange = () => {
    if (!pendingStatusChange) return;
    const { order, field, nextValue } = pendingStatusChange;

    setSalesOrders((prev) =>
      prev.map((item) =>
        item.id === order.id ? { ...item, [field]: nextValue } : item
      )
    );
    setViewOrderTarget((prev) =>
      prev && prev.id === order.id ? { ...prev, [field]: nextValue } : prev
    );

    const readableField =
      field === "stockStatus" ? "Stock Status" : "Order Status";
    setBannerMsg(
      `${order.orderNo} ${readableField} updated to "${nextValue}".`
    );
    setPendingStatusChange(null);
  };

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div className={styles.headerTitleBlock}>
          <h1 className={styles.title}>
            {activeTab === "QUOTATIONS" ? "Quotations" : "Sales Orders"}
          </h1>
          <p className={styles.subtitle}>
            {activeTab === "QUOTATIONS"
              ? "Create, review, and track customer timber price quotations."
              : "Manage confirmed customer orders, stock reservations, and dispatch readiness."}
          </p>
        </div>

        <div className={styles.headerRightCluster}>
          <div className={styles.headerActions}>
            <div
              className={styles.viewSwitcher}
              role="tablist"
              aria-label="Switch between Quotations and Sales Orders"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "QUOTATIONS"}
                className={`${styles.viewSwitchBtn} ${
                  activeTab === "QUOTATIONS" ? styles.viewSwitchBtnActive : ""
                }`}
                onClick={() => handleSwitchTab("QUOTATIONS")}
              >
                <span>Quotations</span>
                <span className={styles.viewSwitchCount}>
                  {quotations.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "SALES_ORDERS"}
                className={`${styles.viewSwitchBtn} ${
                  activeTab === "SALES_ORDERS" ? styles.viewSwitchBtnActive : ""
                }`}
                onClick={() => handleSwitchTab("SALES_ORDERS")}
              >
                <span>Sales Orders</span>
                <span
                  className={`${styles.viewSwitchCount} ${styles.viewSwitchCountAmber}`}
                >
                  {salesOrders.length}
                </span>
              </button>
            </div>

            <Button
              type="button"
              variant="secondary"
              leftIcon={<Icon name="download" size={16} />}
              onClick={handleExportCsv}
            >
              Export Doc
            </Button>

            {activeTab === "QUOTATIONS" && (
              <Button
                type="button"
                variant="primary"
                leftIcon={<Icon name="plus" size={16} />}
                onClick={handleOpenCreateModal}
              >
                New Quotation
              </Button>
            )}
          </div>
        </div>
      </div>

      {bannerMsg && (
        <Callout tone="ok" title="Updated">
          {bannerMsg}
        </Callout>
      )}

      {activeTab === "QUOTATIONS" ? (
        <>
          <div className={styles.kpiGrid}>
            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Total Quotations</span>
              <span className={styles.kpiValue}>{quoteMetrics.total}</span>
              <span className={styles.kpiSub}>All generated quotes</span>
            </div>

            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Pending Approval</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueWarn}`}>
                {quoteMetrics.pending}
              </span>
              <span className={styles.kpiSub}>Awaiting customer response</span>
            </div>

            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Approved</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueOk}`}>
                {quoteMetrics.approved}
              </span>
              <span className={styles.kpiSub}>Ready to convert to order</span>
            </div>

            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Expired</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueCrit}`}>
                {quoteMetrics.expired}
              </span>
              <span className={styles.kpiSub}>Past validity period</span>
            </div>
          </div>

          <div className={styles.filterCard}>
            <TextField
              id="quotationSearch"
              label="Search Quotations"
              icon="search"
              placeholder="Search by quotation no. or customer name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <SelectField
              id="quotationStatusFilter"
              label="Status"
              options={QUOTE_STATUS_OPTIONS}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            />

            <SelectField
              id="quotationDateFilter"
              label="Date Range"
              options={DATE_RANGE_OPTIONS}
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
            />
          </div>

          <div className={styles.tableCard}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Quote No.</th>
                  <th>Date &amp; Time</th>
                  <th>Customer</th>
                  <th>Valid Until</th>
                  <th>Total (LKR)</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className={styles.emptyCell}>
                      Loading quotations...
                    </td>
                  </tr>
                ) : filteredQuotations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className={styles.emptyCell}>
                      No quotations match your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredQuotations.map((row) => {
                    const canEdit =
                      row.status === "Sent" ||
                      row.status === "Pending" ||
                      row.status === "Draft";
                    const canConvert = row.status === "Approved";
                    const rowTime =
                      storedExtrasById[row.id]?.createdTime ||
                      getFallbackQuoteTime(row.quoteNo);

                    return (
                      <tr key={row.id}>
                        <td className={styles.codeCell}>{row.quoteNo}</td>
                        <td>
                          <span className={styles.dateTimeCell}>
                            <span>{row.date}</span>
                            <span className={styles.timeSubText}>{rowTime}</span>
                          </span>
                        </td>
                        <td className={styles.nameCell}>{row.customerName}</td>
                        <td>{row.validUntil}</td>
                        <td className={styles.amountCell}>
                          {formatAmountLkr(row.totalLkr)}
                        </td>
                        <td>
                          <Badge tone={getQuoteStatusBadgeTone(row.status)}>
                            {row.status}
                          </Badge>
                        </td>
                        <td>
                          <div className={styles.actionGroup}>
                            <button
                              type="button"
                              className={styles.rowLink}
                              onClick={() => setViewQuoteTarget(row)}
                            >
                              View
                            </button>

                            {canEdit && (
                              <>
                                <span className={styles.actionSep}>/</span>
                                <button
                                  type="button"
                                  className={styles.rowLink}
                                  onClick={() => handleOpenEditModal(row)}
                                >
                                  Edit
                                </button>
                              </>
                            )}

                            {canConvert && (
                              <button
                                type="button"
                                className={styles.convertPillBtn}
                                onClick={() => setConvertTarget(row)}
                              >
                                Convert to Order
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            <div className={styles.tableFooter}>
              <span>
                Showing 1-{filteredQuotations.length} of {quotations.length}{" "}
                quotations
              </span>
              <span>
                Switch to Sales Orders above to view confirmed customer orders
              </span>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className={styles.kpiGridThree}>
            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Open Orders</span>
              <span className={styles.kpiValue}>
                {orderMetrics.openOrders}
              </span>
              <span className={styles.kpiSub}>Active orders in pipeline</span>
            </div>

            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Processing</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueWarn}`}>
                {orderMetrics.processing}
              </span>
              <span className={styles.kpiSub}>Preparing timber stock</span>
            </div>

            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Ready for Dispatch</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueOk}`}>
                {orderMetrics.readyForDispatch}
              </span>
              <span className={styles.kpiSub}>Cleared credit &amp; stock</span>
            </div>
          </div>

          <div className={styles.filterCard}>
            <TextField
              id="salesOrderSearch"
              label="Search Sales Orders"
              icon="search"
              placeholder="Search by order no., quote no., or customer name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <SelectField
              id="salesOrderStatusFilter"
              label="Order Status"
              options={ORDER_STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            />

            <SelectField
              id="salesOrderDateFilter"
              label="Order Date"
              options={DATE_RANGE_OPTIONS}
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
            />
          </div>

          <div className={styles.tableCard}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Order No.</th>
                  <th>Date &amp; Time</th>
                  <th>Customer</th>
                  <th>From Quote</th>
                  <th>Total (LKR)</th>
                  <th>Stock Status</th>
                  <th>Order Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredSalesOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className={styles.emptyCell}>
                      No sales orders match your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredSalesOrders.map((order) => (
                    <tr
                      key={order.id}
                      className={
                        highlightedOrderId === order.id
                          ? styles.highlightedOrderRow
                          : ""
                      }
                    >
                      <td className={styles.codeCell}>
                        <span>{order.orderNo}</span>
                        {highlightedOrderId === order.id && (
                          <span className={styles.quoteRefSub}>New</span>
                        )}
                      </td>
                      <td>
                        <span className={styles.dateTimeCell}>
                          <span>{order.date}</span>
                          <span className={styles.timeSubText}>
                            {order.createdTime}
                          </span>
                        </span>
                      </td>
                      <td className={styles.nameCell}>{order.customerName}</td>
                      <td>{order.fromQuoteNo}</td>
                      <td className={styles.amountCell}>
                        {formatAmountLkr(order.totalLkr)}
                      </td>
                      <td>
                        <div className={styles.statusControlCell}>
                          <Badge tone={getStockBadgeTone(order.stockStatus)}>
                            {order.stockStatus}
                          </Badge>
                          <select
                            aria-label={`Change stock status for ${order.orderNo}`}
                            className={styles.inlineStatusSelect}
                            value={order.stockStatus}
                            onChange={(e) => {
                              const nextStock = e.target
                                .value as StockReservationStatus;
                              if (nextStock !== order.stockStatus) {
                                setPendingStatusChange({
                                  order,
                                  field: "stockStatus",
                                  nextValue: nextStock,
                                });
                              }
                            }}
                          >
                            {STOCK_STATUS_CHOICES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td>
                        <div className={styles.statusControlCell}>
                          <Badge tone={getOrderBadgeTone(order.orderStatus)}>
                            {order.orderStatus}
                          </Badge>
                          <select
                            aria-label={`Change order status for ${order.orderNo}`}
                            className={styles.inlineStatusSelect}
                            value={order.orderStatus}
                            onChange={(e) => {
                              const nextOrd = e.target
                                .value as SalesOrderProgressStatus;
                              if (nextOrd !== order.orderStatus) {
                                setPendingStatusChange({
                                  order,
                                  field: "orderStatus",
                                  nextValue: nextOrd,
                                });
                              }
                            }}
                          >
                            {ORDER_STATUS_CHOICES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.rowLink}
                          onClick={() => setViewOrderTarget(order)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div className={styles.tableFooter}>
              <span>
                Showing 1-{filteredSalesOrders.length} of {salesOrders.length}{" "}
                sales orders
              </span>
              <span>
                Changing Stock Status or Order Status prompts for confirmation
              </span>
            </div>
          </div>

          <div className={styles.workflowBar}>
            <span>
              <strong>Order Workflow:</strong> Approved Quote → Sales Order →
              Stock Reserved → Dispatch → Invoice
            </span>
            <span>
              * Dispatch is blocked if customer exceeds credit limit without
              approval.
            </span>
          </div>
        </>
      )}

      {/* Quotation Details Pop-up */}
      {viewQuoteTarget && (
        <div
          className={styles.quoteModalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="quotation-details-modal-title"
          onClick={() => setViewQuoteTarget(null)}
        >
          <div
            className={styles.quoteModalDialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.quoteModalTopbar}>
              <span className={styles.quoteModalTopbarLabel}>
                Quotations / {viewQuoteTarget.quoteNo}
              </span>
              <button
                type="button"
                className={styles.quoteModalCloseX}
                aria-label="Close modal"
                onClick={() => setViewQuoteTarget(null)}
              >
                ×
              </button>
            </div>

            <div className={styles.quoteModalBody}>
              <div className={styles.quoteDetailHeaderTop}>
                <div>
                  <div className={styles.quoteDetailTitleRow}>
                    <h2
                      id="quotation-details-modal-title"
                      className={styles.quoteModalTitle}
                    >
                      {viewQuoteTarget.quoteNo}
                    </h2>
                    <Badge tone={getQuoteStatusBadgeTone(viewQuoteTarget.status)}>
                      Status: {viewQuoteTarget.status}
                    </Badge>
                    {linkedOrderForViewedQuote && (
                      <span className={styles.quoteRefSub}>
                        Order: {linkedOrderForViewedQuote.orderNo}
                      </span>
                    )}
                  </div>

                  <div className={styles.quoteDetailMetaLine}>
                    <span>{viewQuoteCustomerProfile.customerName}</span>
                    <span>•</span>
                    <span>
                      Created {viewQuoteTarget.date} at {viewQuoteCreatedTime}
                    </span>
                    <span>•</span>
                    <span>Valid until {viewQuoteTarget.validUntil}</span>
                  </div>
                </div>

                <div className={styles.quoteDetailActions}>
                  <button
                    type="button"
                    className={styles.quoteSecondaryBtn}
                    onClick={() =>
                      handleDownloadQuotationDocument(viewQuoteTarget)
                    }
                  >
                    Download Document
                  </button>
                  <button
                    type="button"
                    className={styles.quoteSecondaryBtn}
                    onClick={() =>
                      handleSendQuotationToCustomer(viewQuoteTarget)
                    }
                  >
                    Send to Customer
                  </button>

                  {viewQuoteTarget.status === "Converted" ? (
                    <button
                      type="button"
                      className={styles.quoteUndoBtn}
                      onClick={() => setUndoTarget(viewQuoteTarget)}
                    >
                      Undo Conversion
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.quotePrimaryBtn}
                      onClick={() => setConvertTarget(viewQuoteTarget)}
                    >
                      Convert to Order
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.quoteDetailPillsRow}>
                <span className={styles.quoteDetailPill}>
                  Stock: {viewQuoteReservedQty.toFixed(2)} m³ Reserved
                </span>
                <span className={styles.quoteDetailPill}>
                  Customer Response:{" "}
                  {getCustomerResponseLabel(viewQuoteTarget.status)}
                </span>
              </div>

              {/* Creative Customer Details Card inside Quotation View */}
              <div className={styles.customerProfileCard}>
                <div className={styles.customerProfileTop}>
                  <div className={styles.customerIdentityBlock}>
                    <div className={styles.customerAvatar}>
                      {getCustomerInitials(viewQuoteCustomerProfile.customerName)}
                    </div>
                    <div>
                      <h3 className={styles.customerNameHeading}>
                        {viewQuoteCustomerProfile.customerName}
                      </h3>
                      <div className={styles.customerMetaTagRow}>
                        <span className={styles.customerIdBadge}>
                          ID / BR: {viewQuoteCustomerProfile.idOrBrNumber}
                        </span>
                        <span>•</span>
                        <span>{viewQuoteCustomerProfile.segment}</span>
                        <span>•</span>
                        <span>{viewQuoteCustomerProfile.customerCode}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.customerContactGrid}>
                  <div className={styles.customerContactItem}>
                    <span className={styles.customerContactLabel}>Address</span>
                    <span className={styles.customerContactVal}>
                      {viewQuoteCustomerProfile.address}
                    </span>
                  </div>

                  <div className={styles.customerContactItem}>
                    <span className={styles.customerContactLabel}>
                      Phone Numbers
                    </span>
                    <span className={styles.customerContactVal}>
                      {viewQuoteCustomerProfile.phoneNumbers.length > 0
                        ? viewQuoteCustomerProfile.phoneNumbers.join(" / ")
                        : "Not provided"}
                    </span>
                  </div>

                  <div className={styles.customerContactItem}>
                    <span className={styles.customerContactLabel}>Email</span>
                    <span className={styles.customerContactVal}>
                      {viewQuoteCustomerProfile.email || "Not provided"}
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.quoteDetailSummaryGrid}>
                <div className={styles.quoteDetailSummaryCell}>
                  <span className={styles.quoteDetailSummaryLabel}>
                    Customer
                  </span>
                  <span className={styles.quoteDetailSummaryValue}>
                    {viewQuoteCustomerProfile.customerName}
                  </span>
                  <span className={styles.quoteDetailSummarySub}>
                    {viewQuoteCustomerProfile.idOrBrNumber} •{" "}
                    {viewQuoteCustomerProfile.segment}
                  </span>
                </div>

                <div className={styles.quoteDetailSummaryCell}>
                  <span className={styles.quoteDetailSummaryLabel}>
                    Created Date &amp; Time
                  </span>
                  <span className={styles.quoteDetailSummaryValue}>
                    {viewQuoteTarget.date}
                  </span>
                  <span className={styles.quoteDetailSummarySub}>
                    Created at {viewQuoteCreatedTime}
                  </span>
                </div>

                <div className={styles.quoteDetailSummaryCell}>
                  <span className={styles.quoteDetailSummaryLabel}>
                    Valid Until
                  </span>
                  <span className={styles.quoteDetailSummaryValue}>
                    {viewQuoteTarget.validUntil}
                  </span>
                  <span className={styles.quoteDetailSummarySub}>
                    14 days validity
                  </span>
                </div>

                <div className={styles.quoteDetailSummaryCell}>
                  <span className={styles.quoteDetailSummaryLabel}>
                    Total Amount
                  </span>
                  <span className={styles.quoteDetailSummaryValue}>
                    {formatAmountLkr(viewQuoteTarget.totalLkr)} LKR
                  </span>
                  <span className={styles.quoteDetailSummarySub}>
                    Inclusive of taxes
                  </span>
                </div>
              </div>

              {/* Quoted Timber Items (Scroll-free expanded list) */}
              <div className={styles.quoteDetailItemsCard}>
                <div className={styles.quoteDetailItemsHead}>
                  <h3 className={styles.quoteSectionTitle}>
                    Quoted Timber Items
                  </h3>
                  <span className={styles.quoteDetailItemsCount}>
                    {viewQuoteLineItems.length} line items
                  </span>
                </div>

                <div className={styles.detailItemsScrollFree}>
                  <table className={styles.quoteDetailItemsTable}>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Species / Grade</th>
                        <th>Size</th>
                        <th>Qty (m³)</th>
                        <th>Unit Price (LKR)</th>
                        <th>Total (LKR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewQuoteLineItems.map((line, idx) => (
                        <tr key={`${line.product}-${idx}`}>
                          <td>{line.product}</td>
                          <td>{line.speciesGrade}</td>
                          <td>{line.size}</td>
                          <td>{line.qtyM3.toFixed(2)}</td>
                          <td>{formatAmountLkr(line.unitPriceLkr)}</td>
                          <td className={styles.amountCell}>
                            {formatAmountLkr(line.totalLkr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={styles.quoteDetailNotesBar}>
                <div className={styles.quoteDetailNotesText}>
                  <strong>Internal Notes:</strong>{" "}
                  {viewQuoteExtra?.referenceNote ||
                    "Customer requested delivery immediately after sales order confirmation."}
                </div>
                <div className={styles.quoteDetailPreparedBy}>
                  Prepared by: <strong>Sales Officer</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sales Order Details Pop-up */}
      {viewOrderTarget && (
        <div
          className={styles.quoteModalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sales-order-details-modal-title"
          onClick={() => setViewOrderTarget(null)}
        >
          <div
            className={styles.quoteModalDialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.quoteModalTopbar}>
              <span className={styles.quoteModalTopbarLabel}>
                Sales Orders / {viewOrderTarget.orderNo}
              </span>
              <button
                type="button"
                className={styles.quoteModalCloseX}
                aria-label="Close modal"
                onClick={() => setViewOrderTarget(null)}
              >
                ×
              </button>
            </div>

            <div className={styles.quoteModalBody}>
              <div className={styles.quoteDetailHeaderTop}>
                <div>
                  <div className={styles.quoteDetailTitleRow}>
                    <h2
                      id="sales-order-details-modal-title"
                      className={styles.quoteModalTitle}
                    >
                      {viewOrderTarget.orderNo}
                    </h2>
                    <Badge tone={getOrderBadgeTone(viewOrderTarget.orderStatus)}>
                      Order: {viewOrderTarget.orderStatus}
                    </Badge>
                    <Badge tone={getStockBadgeTone(viewOrderTarget.stockStatus)}>
                      Stock: {viewOrderTarget.stockStatus}
                    </Badge>
                  </div>

                  <div className={styles.quoteDetailMetaLine}>
                    <span>From Quote {viewOrderTarget.fromQuoteNo}</span>
                    <span>•</span>
                    <span>
                      Created {viewOrderTarget.date} at{" "}
                      {viewOrderTarget.createdTime}
                    </span>
                  </div>
                </div>

                <div className={styles.quoteDetailActions}>
                  <button
                    type="button"
                    className={styles.quoteSecondaryBtn}
                    onClick={() =>
                      handleDownloadSalesOrderDocument(viewOrderTarget)
                    }
                  >
                    Download Document
                  </button>
                  <button
                    type="button"
                    className={styles.quoteSecondaryBtn}
                    onClick={() => setViewOrderTarget(null)}
                  >
                    Close
                  </button>
                </div>
              </div>

              {/* Creative Customer Details Card inside Sales Order View */}
              <div className={styles.customerProfileCard}>
                <div className={styles.customerProfileTop}>
                  <div className={styles.customerIdentityBlock}>
                    <div className={styles.customerAvatar}>
                      {getCustomerInitials(
                        viewedOrderCustomerProfile.customerName
                      )}
                    </div>
                    <div>
                      <h3 className={styles.customerNameHeading}>
                        {viewedOrderCustomerProfile.customerName}
                      </h3>
                      <div className={styles.customerMetaTagRow}>
                        <span className={styles.customerIdBadge}>
                          ID / BR: {viewedOrderCustomerProfile.idOrBrNumber}
                        </span>
                        <span>•</span>
                        <span>{viewedOrderCustomerProfile.segment}</span>
                        <span>•</span>
                        <span>{viewedOrderCustomerProfile.customerCode}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.customerContactGrid}>
                  <div className={styles.customerContactItem}>
                    <span className={styles.customerContactLabel}>Address</span>
                    <span className={styles.customerContactVal}>
                      {viewedOrderCustomerProfile.address}
                    </span>
                  </div>

                  <div className={styles.customerContactItem}>
                    <span className={styles.customerContactLabel}>
                      Phone Numbers
                    </span>
                    <span className={styles.customerContactVal}>
                      {viewedOrderCustomerProfile.phoneNumbers.length > 0
                        ? viewedOrderCustomerProfile.phoneNumbers.join(" / ")
                        : "Not provided"}
                    </span>
                  </div>

                  <div className={styles.customerContactItem}>
                    <span className={styles.customerContactLabel}>Email</span>
                    <span className={styles.customerContactVal}>
                      {viewedOrderCustomerProfile.email || "Not provided"}
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.quoteDetailSummaryGrid}>
                <div className={styles.quoteDetailSummaryCell}>
                  <span className={styles.quoteDetailSummaryLabel}>
                    Source Quotation
                  </span>
                  <span className={styles.quoteDetailSummaryValue}>
                    {viewOrderTarget.fromQuoteNo}
                  </span>
                  <span className={styles.quoteDetailSummarySub}>
                    Approved reference
                  </span>
                </div>

                <div className={styles.quoteDetailSummaryCell}>
                  <span className={styles.quoteDetailSummaryLabel}>
                    Order Date &amp; Time
                  </span>
                  <span className={styles.quoteDetailSummaryValue}>
                    {viewOrderTarget.date}
                  </span>
                  <span className={styles.quoteDetailSummarySub}>
                    Created at {viewOrderTarget.createdTime}
                  </span>
                </div>

                <div className={styles.quoteDetailSummaryCell}>
                  <span className={styles.quoteDetailSummaryLabel}>
                    Stock Reservation
                  </span>
                  <span className={styles.quoteDetailSummaryValue}>
                    {viewOrderTarget.stockStatus}
                  </span>
                  <span className={styles.quoteDetailSummarySub}>
                    Yard allocation status
                  </span>
                </div>

                <div className={styles.quoteDetailSummaryCell}>
                  <span className={styles.quoteDetailSummaryLabel}>
                    Order Total
                  </span>
                  <span className={styles.quoteDetailSummaryValue}>
                    {formatAmountLkr(viewOrderTarget.totalLkr)} LKR
                  </span>
                  <span className={styles.quoteDetailSummarySub}>
                    Inclusive of taxes
                  </span>
                </div>
              </div>

              {/* Order Timber Items (Scroll-free expanded list) */}
              <div className={styles.quoteDetailItemsCard}>
                <div className={styles.quoteDetailItemsHead}>
                  <h3 className={styles.quoteSectionTitle}>
                    Order Timber Items
                  </h3>
                  <span className={styles.quoteDetailItemsCount}>
                    {viewedOrderLineItems.length} line items
                  </span>
                </div>

                <div className={styles.detailItemsScrollFree}>
                  <table className={styles.quoteDetailItemsTable}>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Species / Grade</th>
                        <th>Size</th>
                        <th>Qty (m³)</th>
                        <th>Unit Price (LKR)</th>
                        <th>Total (LKR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewedOrderLineItems.map((line, idx) => (
                        <tr key={`${line.product}-${idx}`}>
                          <td>{line.product}</td>
                          <td>{line.speciesGrade}</td>
                          <td>{line.size}</td>
                          <td>{line.qtyM3.toFixed(2)}</td>
                          <td>{formatAmountLkr(line.unitPriceLkr)}</td>
                          <td className={styles.amountCell}>
                            {formatAmountLkr(line.totalLkr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={styles.quoteDetailNotesBar}>
                <div className={styles.quoteDetailNotesText}>
                  <strong>Dispatch Notes:</strong>{" "}
                  {viewOrderTarget.notes ||
                    "Verify stock reservation and dispatch schedule prior to loading."}
                </div>
                <div className={styles.quoteDetailPreparedBy}>
                  Handled by: <strong>Sales Officer</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Quotation Pop-up */}
      {editorMode && (
        <div
          className={styles.quoteModalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="quotation-editor-modal-title"
          onClick={() => setEditorMode(null)}
        >
          <div
            className={styles.quoteModalDialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.quoteModalTopbar}>
              <span className={styles.quoteModalTopbarLabel}>
                {editorMode === "EDIT"
                  ? "Quotations / Edit Quotation"
                  : "Quotations / Create Quotation"}
              </span>
              <button
                type="button"
                className={styles.quoteModalCloseX}
                aria-label="Close modal"
                onClick={() => setEditorMode(null)}
              >
                ×
              </button>
            </div>

            <div className={styles.quoteModalBody}>
              <div className={styles.quoteModalHeaderRow}>
                <div>
                  <h2
                    id="quotation-editor-modal-title"
                    className={styles.quoteModalTitle}
                  >
                    {editorMode === "EDIT"
                      ? "Edit Quotation"
                      : "Create Quotation"}
                  </h2>
                  <p className={styles.quoteModalSubtitle}>
                    {editorMode === "EDIT"
                      ? "Update quotation details, timber line items, quantities, and validity."
                      : "Select timber products, verify available stock, and generate a customer quote."}
                  </p>
                </div>
                <span className={styles.quoteRequiredHint}>
                  * Required fields
                </span>
              </div>

              {errorMsg && (
                <div className={styles.quoteErrorBox}>{errorMsg}</div>
              )}

              <div className={styles.quoteSectionCard}>
                <h3 className={styles.quoteSectionTitle}>
                  1 Quotation Details
                </h3>

                <div className={styles.quoteDetailsRow}>
                  <div className={styles.quoteField}>
                    <label
                      htmlFor="quoteCustomerInput"
                      className={styles.quoteFieldLabel}
                    >
                      Customer <span className={styles.quoteReqStar}>*</span>
                    </label>
                    <SearchableSelect
                      value={selectedCustomerId}
                      onChange={(val) => setSelectedCustomerId(val)}
                      options={customers}
                      placeholder="Type name or ID/BR..."
                      getOptionValue={(c) => String(c.id ?? c.customerCode ?? "")}
                      getOptionLabel={(c) =>
                        c.customerName || c.name || String(c.id ?? "")
                      }
                      getOptionSubLabel={(c) => {
                        const code = c.customerCode || c.id || "";
                        const idBr = c.idOrBrNumber || c.brNumber || "";
                        return [code, idBr ? `ID/BR: ${idBr}` : ""]
                          .filter(Boolean)
                          .join(" • ");
                      }}
                    />
                  </div>

                  <div className={styles.quoteField}>
                    <label
                      htmlFor="quoteDate"
                      className={styles.quoteFieldLabel}
                    >
                      Quotation Date{" "}
                      <span className={styles.quoteReqStar}>*</span>
                    </label>
                    <input
                      id="quoteDate"
                      type="date"
                      className={styles.quoteControl}
                      value={quotationDate}
                      onChange={(e) => setQuotationDate(e.target.value)}
                    />
                  </div>

                  <div className={styles.quoteField}>
                    <label
                      htmlFor="quoteValidUntil"
                      className={styles.quoteFieldLabel}
                    >
                      Valid Until <span className={styles.quoteReqStar}>*</span>
                    </label>
                    <input
                      id="quoteValidUntil"
                      type="date"
                      className={styles.quoteControl}
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                    />
                  </div>

                  <div className={styles.quoteField}>
                    <label
                      htmlFor="quoteReference"
                      className={styles.quoteFieldLabel}
                    >
                      Reference / Note
                    </label>
                    <input
                      id="quoteReference"
                      type="text"
                      className={styles.quoteControl}
                      placeholder="Optional reference"
                      value={referenceNote}
                      onChange={(e) => setReferenceNote(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.quoteSectionCard}>
                <div className={styles.quoteSectionHead}>
                  <h3 className={styles.quoteSectionTitle}>
                    2 Quotation Items
                  </h3>
                  <button
                    type="button"
                    className={styles.quoteSecondaryBtn}
                    onClick={handleAddItem}
                  >
                    + Add Item
                  </button>
                </div>

                <div className={styles.quoteItemsWrap}>
                  <table className={styles.quoteItemsTable}>
                    <thead>
                      <tr>
                        <th>Item / Timber Product</th>
                        <th>Species</th>
                        <th>Grade</th>
                        <th>Size</th>
                        <th>Available (m³)</th>
                        <th>Qty (m³)</th>
                        <th>Unit Price (LKR)</th>
                        <th>Total (LKR)</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((row) => {
                        const hasPricing =
                          row.unitPrice !== null && row.unitPrice !== undefined;
                        const lineTotal =
                          Number(row.qty || 0) * Number(row.unitPrice || 0);

                        return (
                          <tr key={row.rowId}>
                            <td>
                              <SearchableSelect
                                compact
                                value={row.productType}
                                onChange={(val) =>
                                  updateItemField(row.rowId, "productType", val)
                                }
                                options={PRODUCT_OPTIONS}
                                placeholder="Select or type..."
                                getOptionValue={(o) => o}
                                getOptionLabel={(o) => o}
                              />
                            </td>

                            <td>
                              <SearchableSelect
                                compact
                                value={row.species}
                                onChange={(val) =>
                                  updateItemField(row.rowId, "species", val)
                                }
                                options={SPECIES_OPTIONS}
                                placeholder="Select or type..."
                                getOptionValue={(o) => o}
                                getOptionLabel={(o) => o}
                              />
                            </td>

                            <td>
                              <SearchableSelect
                                compact
                                value={row.grade}
                                onChange={(val) =>
                                  updateItemField(row.rowId, "grade", val)
                                }
                                options={GRADE_OPTIONS}
                                placeholder="Select or type..."
                                getOptionValue={(o) => o}
                                getOptionLabel={(o) => o}
                              />
                            </td>

                            <td>
                              <SearchableSelect
                                compact
                                value={row.size}
                                onChange={(val) =>
                                  updateItemField(row.rowId, "size", val)
                                }
                                options={SIZE_OPTIONS}
                                placeholder="Select or type..."
                                getOptionValue={(o) => o}
                                getOptionLabel={(o) => o}
                              />
                            </td>

                            <td>
                              {row.availableQty !== null &&
                              row.availableQty !== undefined
                                ? Number(row.availableQty).toFixed(2)
                                : "-"}
                            </td>

                            <td>
                              <div className={styles.quoteQtyBox}>
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  max={row.availableQty ?? undefined}
                                  placeholder="0.00"
                                  aria-label="Quantity in cubic meters"
                                  value={row.qty}
                                  onChange={(e) =>
                                    handleQtyChange(row.rowId, e.target.value)
                                  }
                                />
                              </div>
                            </td>

                            <td>
                              {hasPricing
                                ? formatAmountLkr(row.unitPrice!)
                                : "-"}
                            </td>

                            <td className={styles.amountCell}>
                              {hasPricing || Number(row.qty || 0) > 0
                                ? formatAmountLkr(lineTotal)
                                : "-"}
                            </td>

                            <td>
                              <button
                                type="button"
                                className={styles.quoteRemoveBtn}
                                title="Remove item"
                                aria-label="Remove item"
                                onClick={() => handleRemoveItem(row.rowId)}
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={styles.quoteBottomTwoCol}>
                <div className={styles.quoteSectionCard}>
                  <h3 className={styles.quoteSectionTitle}>
                    3 Stock Check &amp; Reservation
                  </h3>

                  <div className={styles.quoteStockNoteBox}>
                    Requested quantities are checked against available yard stock.
                    Only available stock can be reserved; inventory levels must
                    never become negative.
                  </div>

                  <label className={styles.quoteCheckboxRow}>
                    <input
                      type="checkbox"
                      checked={reserveStock}
                      onChange={(e) => setReserveStock(e.target.checked)}
                    />
                    <span>Reserve available stock when quotation is saved</span>
                  </label>
                </div>

                <div className={styles.quoteSectionCard}>
                  <div className={styles.quoteSummaryRow}>
                    <span>Subtotal</span>
                    <span className={styles.quoteSummaryValue}>
                      {formatAmountLkr(subtotal)} LKR
                    </span>
                  </div>

                  <div className={styles.quoteSummaryRow}>
                    <span>Discount / Tax (VAT)</span>
                    <span className={styles.quoteSummaryValue}>
                      {formatAmountLkr(discountOrTaxAmount)} LKR
                    </span>
                  </div>

                  <div className={styles.quoteSummaryTotal}>
                    <span>Grand Total (LKR)</span>
                    <span>{formatAmountLkr(grandTotal)}</span>
                  </div>
                </div>
              </div>

              <div className={styles.quoteModalFooter}>
                <span className={styles.quoteFooterHint}>
                  Review item dimensions and stock availability before saving
                  quote.
                </span>

                <div className={styles.quoteFooterActions}>
                  <button
                    type="button"
                    className={styles.quoteSecondaryBtn}
                    disabled={submitting}
                    onClick={() => setEditorMode(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={styles.quoteSecondaryBtn}
                    disabled={submitting}
                    onClick={() => persistQuotation("Draft")}
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    className={styles.quotePrimaryBtn}
                    disabled={submitting}
                    onClick={() => persistQuotation("Sent")}
                  >
                    {editorMode === "EDIT" ? "Save Changes" : "Create Quote"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Convert Quotation to Sales Order */}
      <ConfirmDialog
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Quotation to Sales Order"
        description={
          convertTarget
            ? `Are you sure you want to convert quotation ${convertTarget.quoteNo} for ${convertTarget.customerName} (${formatAmountLkr(convertTarget.totalLkr)} LKR) into a Sales Order?`
            : ""
        }
        confirmLabel="Yes, Convert to Order"
        tone="primary"
        onConfirm={handleConfirmConvert}
      />

      {/* Confirm Undo Conversion */}
      <ConfirmDialog
        open={Boolean(undoTarget)}
        onClose={() => setUndoTarget(null)}
        title="Undo Quotation Conversion"
        description={
          undoTarget
            ? `Are you sure you want to undo the conversion for ${undoTarget.quoteNo}? The linked Sales Order will be removed and the quotation status restored.`
            : ""
        }
        confirmLabel="Yes, Undo Conversion"
        tone="danger"
        onConfirm={handleConfirmUndoConvert}
      />

      {/* Confirm Sales Order Stock / Order Status Change */}
      <ConfirmDialog
        open={Boolean(pendingStatusChange)}
        onClose={() => setPendingStatusChange(null)}
        title={
          pendingStatusChange?.field === "stockStatus"
            ? "Confirm Stock Status Change"
            : "Confirm Order Status Change"
        }
        description={
          pendingStatusChange
            ? `Are you sure you want to change ${
                pendingStatusChange.field === "stockStatus"
                  ? "Stock Status"
                  : "Order Status"
              } for ${pendingStatusChange.order.orderNo} to "${pendingStatusChange.nextValue}"?`
            : ""
        }
        confirmLabel="Confirm Change"
        tone="primary"
        onConfirm={handleConfirmStatusChange}
      />
    </div>
  );
}