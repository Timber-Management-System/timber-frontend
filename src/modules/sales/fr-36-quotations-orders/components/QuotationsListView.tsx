"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiError, USE_MOCK_API } from "@/shared/lib/api-client";
import { Badge, type BadgeTone } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";
import { Callout } from "@/shared/components/ui/Callout";
import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";
import { DataTable, tableStyles } from "@/shared/components/ui/DataTable";
import { EmptyState } from "@/shared/components/ui/EmptyState";
import { Icon } from "@/shared/components/ui/Icon";
import { SelectField, type SelectOption } from "@/shared/components/ui/SelectField";
import { TextField } from "@/shared/components/ui/TextField";

import {
  approveQuotation,
  cancelSalesOrder,
  confirmSalesOrder,
  convertQuotationToOrder,
  createQuotationWithLines,
  fetchQuotationLines,
  fetchQuotations,
  fetchReferenceLookups,
  fetchSalesOrderLines,
  fetchSalesOrders,
  sendQuotation,
  submitQuotation,
  updateQuotationHeader,
  type CustomerApiOption,
  type PriceListApiRow,
  type SpeciesApiOption,
  type StockItemApiRow,
} from "../api/quotationsApi";
import type {
  QuotationRecord,
  QuotationStatus,
  SalesOrderLineDisplay,
  SalesOrderProgressStatus,
  SalesOrderRecord,
  StockReservationStatus,
} from "../types/quotation.types";
import styles from "./QuotationsListView.module.css";

const DUPLICATE_ITEM_MESSAGE =
  "This item has already been added to this quotation.";

type ActiveTabMode = "QUOTATIONS" | "SALES_ORDERS";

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

const QUOTE_STATUS_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Status: All statuses" },
  { value: "Draft", label: "Draft" },
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
  { value: "Sent", label: "Sent" },
  { value: "Expired", label: "Expired" },
  { value: "Converted", label: "Converted" },
];

const ORDER_STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Order Status: All" },
  { value: "Draft", label: "Draft" },
  { value: "Confirmed", label: "Confirmed" },
  { value: "In Production", label: "In Production" },
  { value: "Ready", label: "Ready" },
  { value: "Dispatched", label: "Dispatched" },
  { value: "Delivered", label: "Delivered" },
  { value: "Cancelled", label: "Cancelled" },
];

const DATE_RANGE_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Date Range: All dates" },
  { value: "LAST_7", label: "Last 7 days" },
  { value: "LAST_30", label: "Last 30 days" },
  { value: "THIS_MONTH", label: "This month" },
];

const PRODUCT_OPTIONS = ["Sawn Timber", "Timber Plank", "Timber Beam"];
// Grades are the codes used by stock and price lists; only the label says "Grade".
const GRADE_OPTIONS = ["A", "B", "C"];
/** Sample sizes of the demo. The live form offers the sizes that are in stock or priced. */
const DEMO_SIZE_OPTIONS = ["2 × 4 in", "2 × 2 in", "3 × 4 in", "4 × 4 in", "1 × 8 in", "1 × 6 in"];

interface QuoteItemRow {
  rowId: string;
  productType: string;
  speciesId: string;
  grade: string;
  size: string;
  availableQty: number | null;
  qty: string;
  unitPrice: string;
  priceListId: number | null;
}

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getFallbackQuoteTime(quoteNo: string): string {
  const digits = parseInt(quoteNo.replace(/\D/g, ""), 10) || 216;
  const hour24 = 8 + (digits % 9);
  const minute = (digits * 7) % 60;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function createEmptyItemRow(seq: number): QuoteItemRow {
  return {
    rowId: `quote-row-${seq}`,
    productType: "Sawn Timber",
    speciesId: "",
    grade: "A",
    size: USE_MOCK_API ? "2 × 4 in" : "",
    availableQty: null,
    qty: "",
    unitPrice: "",
    priceListId: null,
  };
}

function buildItemSignature(row: {
  productType: string;
  speciesId: string;
  grade: string;
  size: string;
}): string {
  return [
    row.productType.trim().toLowerCase(),
    row.speciesId.trim().toLowerCase(),
    row.grade.trim().toLowerCase(),
    row.size.trim().toLowerCase(),
  ].join("|");
}

function findDuplicateItem(
  rows: QuoteItemRow[],
  targetRowId: string,
  candidate: {
    productType: string;
    speciesId: string;
    grade: string;
    size: string;
  }
): boolean {
  if (!candidate.speciesId) return false;
  const candidateSig = buildItemSignature(candidate);
  return rows.some(
    (r) =>
      r.rowId !== targetRowId &&
      Boolean(r.speciesId) &&
      buildItemSignature(r) === candidateSig
  );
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
    case "Delivered":
    case "Ready":
      return "ok";
    case "Confirmed":
    case "In Production":
    case "Dispatched":
      return "warn";
    case "Cancelled":
      return "crit";
    case "Draft":
    default:
      return "neutral";
  }
}

function getCustomerResponseLabel(status: QuotationStatus): string {
  switch (status) {
    case "Approved":
    case "Converted":
      return "Approved / Confirmed";
    case "Expired":
      return "Validity Expired";
    case "Draft":
      return "Draft (Not Sent)";
    case "Sent":
      return "Sent to Customer";
    case "Pending":
    default:
      return "Pending Internal Approval";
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

function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    return err.serverMessage || err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function QuotationsListView({
  basePath = "/sales/quotations-orders",
}: {
  basePath?: string;
}) {
  void basePath;

  const [activeTab, setActiveTab] = useState<ActiveTabMode>("QUOTATIONS");
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrderRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerApiOption[]>([]);
  const [speciesList, setSpeciesList] = useState<SpeciesApiOption[]>([]);
  const [stockItems, setStockItems] = useState<StockItemApiRow[]>([]);
  const [priceLists, setPriceLists] = useState<PriceListApiRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateRange, setDateRange] = useState("ALL");
  const [bannerMsg, setBannerMsg] = useState("");
  const [pageErrorMsg, setPageErrorMsg] = useState("");

  // Workflow / Confirm dialog state
  const [convertTarget, setConvertTarget] = useState<QuotationRecord | null>(null);
  const [confirmOrderTarget, setConfirmOrderTarget] = useState<SalesOrderRecord | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<SalesOrderRecord | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  // Details modals state
  const [viewQuoteTarget, setViewQuoteTarget] = useState<QuotationRecord | null>(null);
  const [viewQuoteLines, setViewQuoteLines] = useState<SalesOrderLineDisplay[]>([]);
  const [loadingQuoteLines, setLoadingQuoteLines] = useState(false);

  const [viewOrderTarget, setViewOrderTarget] = useState<SalesOrderRecord | null>(null);
  const [viewOrderLines, setViewOrderLines] = useState<SalesOrderLineDisplay[]>([]);
  const [loadingOrderLines, setLoadingOrderLines] = useState(false);

  // Create / Edit Quotation modal state
  const [editorMode, setEditorMode] = useState<"CREATE" | "EDIT" | null>(null);
  const [editingQuote, setEditingQuote] = useState<QuotationRecord | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [quotationDate, setQuotationDate] = useState(getTodayIso());
  const [validUntil, setValidUntil] = useState(addDaysIso(getTodayIso(), 14));
  const [discountPct, setDiscountPct] = useState("0");
  const [items, setItems] = useState<QuoteItemRow[]>([createEmptyItemRow(1)]);
  const [nextRowSeq, setNextRowSeq] = useState(2);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const customerNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customers) {
      map.set(String(c.id), c.name || c.customerCode);
    }
    return map;
  }, [customers]);

  const speciesNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of speciesList) {
      map.set(s.id, s.commonName || s.name || s.code);
    }
    return map;
  }, [speciesList]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setPageErrorMsg("");
    try {
      const lookups = await fetchReferenceLookups();
      setCustomers(lookups.customers);
      setSpeciesList(lookups.species);
      setStockItems(lookups.stockItems);
      setPriceLists(lookups.priceLists);

      const custMap = new Map<string, string>();
      for (const c of lookups.customers) {
        custMap.set(String(c.id), c.name || c.customerCode);
      }

      const loadedQuotes = await fetchQuotations(custMap);
      setQuotations(loadedQuotes);

      const quoteNoMap = new Map<string, string>();
      for (const q of loadedQuotes) {
        quoteNoMap.set(q.id, q.quoteNo);
      }

      const loadedOrders = await fetchSalesOrders(custMap, quoteNoMap);
      setSalesOrders(loadedOrders);
    } catch (err) {
      setPageErrorMsg(extractApiErrorMessage(err, "Failed to load quotations and sales orders."));
    } finally {
      setLoading(false);
    }
  }, []);

useEffect(() => {
    void (async () => {
      await loadAllData();
    })();
  }, [loadAllData]);

  const resolveCustomerProfile = useCallback(
    (customerId?: string, customerName?: string): CustomerProfileInfo => {
      const cleanId = (customerId || "").trim();
      const match = customers.find((c) => String(c.id) === cleanId);

      if (match) {
        return {
          id: String(match.id),
          customerCode: match.customerCode,
          customerName: match.name || match.customerCode,
          idOrBrNumber: match.contactName || match.customerCode,
          segment: match.type || "Registered Client",
          address: match.address || "Address not recorded",
          phoneNumbers: match.phone ? [match.phone] : [],
          email: match.email || undefined,
        };
      }

      return {
        id: cleanId || "CUS",
        customerCode: cleanId ? `CUS-${cleanId}` : "CUS",
        customerName: customerName || "Customer",
        idOrBrNumber: "-",
        segment: "Registered Timber Client",
        address: "Address not recorded",
        phoneNumbers: [],
      };
    },
    [customers]
  );

  const sizeOptions = useMemo(
    () =>
      USE_MOCK_API
        ? DEMO_SIZE_OPTIONS
        : [...new Set([...stockItems, ...priceLists].map((row) => row.size ?? "").filter(Boolean))].sort(),
    [stockItems, priceLists]
  );

  const resolveStockAndPrice = useCallback(
    (speciesIdStr: string, grade: string, size: string) => {
      if (!speciesIdStr) {
        return { availableQty: null, unitPrice: "", priceListId: null };
      }
      const spId = Number(speciesIdStr);

      // Sum available (onHandM3 - reservedM3) across matching stock items
      const matchingStocks = stockItems.filter(
        (s) =>
          s.speciesId === spId &&
          (USE_MOCK_API
            ? (!grade || !s.grade || s.grade.toLowerCase() === grade.toLowerCase()) &&
              (!size || !s.size || s.size.toLowerCase() === size.toLowerCase())
            : // What an order can reserve: sawn timber of this grade and size. Raw logs are not for sale here.
              s.itemType !== 'LOG' &&
              s.itemType !== 'WIP' &&
              (!grade || s.grade?.toLowerCase() === grade.toLowerCase()) &&
              (!size || s.size?.toLowerCase() === size.toLowerCase()))
      );

      // Only the demo falls back to other sizes: an order reserves the exact product quoted.
      const fallbackStocks =
        matchingStocks.length > 0 || !USE_MOCK_API
          ? matchingStocks
          : stockItems.filter((s) => s.speciesId === spId);

      const availableQty =
        fallbackStocks.length > 0 || !USE_MOCK_API
          ? fallbackStocks.reduce((sum, s) => {
              const onHand = Number(s.onHandM3 ?? 0);
              const reserved = Number(s.reservedM3 ?? 0);
              return sum + Math.max(0, onHand - reserved);
            }, 0)
          : null;

      // Match approved price list
      const matchingPrice =
        priceLists.find(
          (p) =>
            p.speciesId === spId &&
            (!grade || !p.grade || p.grade.toLowerCase() === grade.toLowerCase()) &&
            (!size || !p.size || p.size.toLowerCase() === size.toLowerCase())
        ) ?? (USE_MOCK_API ? priceLists.find((p) => p.speciesId === spId) : undefined);

      return {
        availableQty,
        unitPrice:
          matchingPrice?.pricePerM3 != null
            ? String(Number(matchingPrice.pricePerM3))
            : USE_MOCK_API
              ? "45000"
              : "",
        priceListId: matchingPrice?.id ?? null,
      };
    },
    [stockItems, priceLists]
  );

  const handleOpenQuotationDetails = async (quote: QuotationRecord) => {
    setViewQuoteTarget(quote);
    setViewQuoteLines([]);
    setLoadingQuoteLines(true);
    try {
      const lines = await fetchQuotationLines(quote.id, speciesNameMap);
      setViewQuoteLines(lines);
    } catch {
      setViewQuoteLines([]);
    } finally {
      setLoadingQuoteLines(false);
    }
  };

  const handleOpenSalesOrderDetails = async (order: SalesOrderRecord) => {
    setViewOrderTarget(order);
    setViewOrderLines([]);
    setLoadingOrderLines(true);
    try {
      const lines = await fetchSalesOrderLines(order.id, speciesNameMap);
      setViewOrderLines(lines);
    } catch {
      setViewOrderLines([]);
    } finally {
      setLoadingOrderLines(false);
    }
  };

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
      openOrders: salesOrders.filter(
        (o) => o.orderStatus !== "Delivered" && o.orderStatus !== "Cancelled"
      ).length,
      processing: salesOrders.filter(
        (o) => o.orderStatus === "Draft" || o.orderStatus === "In Production"
      ).length,
      readyForDispatch: salesOrders.filter(
        (o) => o.orderStatus === "Confirmed" || o.orderStatus === "Ready"
      ).length,
    };
  }, [salesOrders]);

  const filteredQuotations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const today = getTodayIso();
    const sevenDaysAgo = addDaysIso(today, -7);
    const thirtyDaysAgo = addDaysIso(today, -30);
    const monthPrefix = today.slice(0, 7);

    return quotations.filter((q) => {
      const matchesSearch =
        !query ||
        q.quoteNo.toLowerCase().includes(query) ||
        q.customerName.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || q.status === statusFilter;

      let matchesDate = true;
      if (dateRange === "THIS_MONTH") {
        matchesDate = q.isoDate.startsWith(monthPrefix);
      } else if (dateRange === "LAST_7") {
        matchesDate = q.isoDate >= sevenDaysAgo;
      } else if (dateRange === "LAST_30") {
        matchesDate = q.isoDate >= thirtyDaysAgo;
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [quotations, searchQuery, statusFilter, dateRange]);

  const filteredSalesOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const today = getTodayIso();
    const sevenDaysAgo = addDaysIso(today, -7);
    const thirtyDaysAgo = addDaysIso(today, -30);
    const monthPrefix = today.slice(0, 7);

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
        matchesDate = o.isoDate.startsWith(monthPrefix);
      } else if (dateRange === "LAST_7") {
        matchesDate = o.isoDate >= sevenDaysAgo;
      } else if (dateRange === "LAST_30") {
        matchesDate = o.isoDate >= thirtyDaysAgo;
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [salesOrders, searchQuery, statusFilter, dateRange]);

  const viewQuoteCustomerProfile = useMemo<CustomerProfileInfo>(() => {
    if (!viewQuoteTarget) {
      return resolveCustomerProfile("", "Customer");
    }
    return resolveCustomerProfile(
      viewQuoteTarget.customerId,
      viewQuoteTarget.customerName
    );
  }, [viewQuoteTarget, resolveCustomerProfile]);

  const viewQuoteTotalQty = useMemo(() => {
    return viewQuoteLines.reduce((sum, item) => sum + item.qtyM3, 0);
  }, [viewQuoteLines]);

  const linkedOrderForViewedQuote = useMemo(() => {
    if (!viewQuoteTarget) return null;
    return (
      salesOrders.find(
        (o) =>
          o.quotationId === viewQuoteTarget.id ||
          o.fromQuoteNo === viewQuoteTarget.quoteNo
      ) ?? null
    );
  }, [viewQuoteTarget, salesOrders]);

  const viewedOrderCustomerProfile = useMemo<CustomerProfileInfo>(() => {
    if (!viewOrderTarget) {
      return resolveCustomerProfile("", "Customer");
    }
    return resolveCustomerProfile(
      viewOrderTarget.customerId,
      viewOrderTarget.customerName
    );
  }, [viewOrderTarget, resolveCustomerProfile]);

  const handleDownloadQuotationDocument = (quote: QuotationRecord) => {
    const customerInfo = resolveCustomerProfile(
      quote.customerId,
      quote.customerName
    );
    const docRows = [
      ["Document Type", "Quotation Document"],
      ["Quotation No.", quote.quoteNo],
      ["Status", quote.status],
      ["Created Date", quote.date],
      ["Valid Until", quote.validUntil],
      ["Customer Name", customerInfo.customerName],
      ["Customer Code", customerInfo.customerCode],
      ["Total Amount (LKR)", formatAmountLkr(quote.totalLkr)],
      [],
      ["Species / Grade", "Size", "Qty (m³)", "Unit Price (LKR)", "Total (LKR)"],
      ...viewQuoteLines.map((l) => [
        l.speciesGrade,
        l.size,
        l.qtyM3.toFixed(3),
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
      ["Stock Status", order.stockStatus],
      ["Order Status", order.orderStatus],
      ["Customer Name", customerInfo.customerName],
      ["Customer Code", customerInfo.customerCode],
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

  const handleQuotationTransition = async (
    quote: QuotationRecord,
    action: "SUBMIT" | "APPROVE" | "SEND"
  ) => {
    setPageErrorMsg("");
    try {
      let updated: QuotationRecord;
      if (action === "SUBMIT") {
        updated = await submitQuotation(quote.id, customerNameMap);
        setBannerMsg(`Quotation ${updated.quoteNo} submitted for approval (PENDING).`);
      } else if (action === "APPROVE") {
        updated = await approveQuotation(quote.id, customerNameMap);
        setBannerMsg(`Quotation ${updated.quoteNo} approved (APPROVED).`);
      } else {
        updated = await sendQuotation(quote.id, customerNameMap);
        setBannerMsg(`Quotation ${updated.quoteNo} marked as sent to customer (SENT).`);
      }
      setQuotations((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      setViewQuoteTarget((prev) => (prev && prev.id === updated.id ? updated : prev));
    } catch (err) {
      setPageErrorMsg(extractApiErrorMessage(err, `Failed to ${action.toLowerCase()} quotation.`));
    }
  };

  const subtotal = useMemo(() => {
    return items.reduce((sum, row) => {
      const qty = Number(row.qty || 0);
      const price = Number(row.unitPrice || 0);
      return sum + qty * price;
    }, 0);
  }, [items]);

  const discountAmount = useMemo(() => {
    const pct = Math.max(0, Math.min(100, Number(discountPct || 0)));
    return (subtotal * pct) / 100;
  }, [subtotal, discountPct]);

  const grandTotal = useMemo(() => {
    return Math.max(subtotal - discountAmount, 0);
  }, [subtotal, discountAmount]);

  const handleOpenCreateModal = () => {
    const today = getTodayIso();
    setErrorMsg("");
    setSubmitting(false);
    setEditorMode("CREATE");
    setEditingQuote(null);
    setSelectedCustomerId(customers[0] ? String(customers[0].id) : "");
    setQuotationDate(today);
    setValidUntil(addDaysIso(today, 14));
    setDiscountPct("0");
    setItems([createEmptyItemRow(1)]);
    setNextRowSeq(2);
  };

  const handleOpenEditModal = (quote: QuotationRecord) => {
    setErrorMsg("");
    setSubmitting(false);
    setEditorMode("EDIT");
    setEditingQuote(quote);
    setSelectedCustomerId(quote.customerId);
    setQuotationDate(quote.isoDate || getTodayIso());
    setValidUntil(quote.validUntilIso || addDaysIso(getTodayIso(), 14));
    setDiscountPct(String(quote.discountPct ?? 0));
  };

  const updateItemField = (
    rowId: string,
    fieldName: "productType" | "speciesId" | "grade" | "size",
    fieldValue: string
  ) => {
    setItems((prev) => {
      const nextRows = prev.map((row) => {
        if (row.rowId !== rowId) return row;
        const updatedFields = { ...row, [fieldName]: fieldValue };
        const resolved = resolveStockAndPrice(
          updatedFields.speciesId,
          updatedFields.grade,
          updatedFields.size
        );

        return {
          ...updatedFields,
          availableQty: resolved.availableQty,
          // Never carry the price of the previous product over to this one.
          unitPrice: USE_MOCK_API ? resolved.unitPrice || row.unitPrice : resolved.unitPrice,
          priceListId: resolved.priceListId,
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
        if (rawVal === "") return { ...row, qty: "" };
        const parsed = parseFloat(rawVal);
        if (Number.isNaN(parsed) || parsed < 0) return { ...row, qty: "0" };
        return { ...row, qty: rawVal };
      })
    );
  };

  const handleUnitPriceChange = (rowId: string, rawVal: string) => {
    setItems((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, unitPrice: rawVal } : row))
    );
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, createEmptyItemRow(nextRowSeq)]);
    setNextRowSeq((n) => n + 1);
  };

  const handleRemoveItem = (rowId: string) => {
    setItems((prev) => {
      const remaining =
        prev.length > 1
          ? prev.filter((r) => r.rowId !== rowId)
          : [createEmptyItemRow(nextRowSeq)];
      if (prev.length <= 1) setNextRowSeq((n) => n + 1);
      return remaining;
    });
  };

  const persistQuotation = async (submitForApproval: boolean) => {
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

    setSubmitting(true);
    try {
      if (editorMode === "EDIT" && editingQuote) {
        const updated = await updateQuotationHeader(
          editingQuote.id,
          {
            customerId: Number(selectedCustomerId),
            quoteDate: quotationDate,
            validUntil,
            discountPct: Number(discountPct || 0),
            version: editingQuote.version,
          },
          customerNameMap
        );
        setQuotations((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
        setBannerMsg(`Quotation ${updated.quoteNo} updated successfully.`);
        setEditorMode(null);
        setEditingQuote(null);
        return;
      }

      const hasDuplicateSpec = items.some((r) =>
        findDuplicateItem(items, r.rowId, r)
      );
      if (hasDuplicateSpec) {
        setErrorMsg(DUPLICATE_ITEM_MESSAGE);
        setSubmitting(false);
        return;
      }

      if (items.some((r) => r.speciesId && Number(r.qty || 0) > 0 && !(Number(r.unitPrice) > 0))) {
        setErrorMsg("A line has no price. Enter one, or approve a price for it under Price lists.");
        setSubmitting(false);
        return;
      }

      const validItems = items.filter(
        (r) =>
          Boolean(r.speciesId) &&
          Number(r.qty || 0) > 0 &&
          Number(r.unitPrice || 0) >= 0
      );

      if (validItems.length === 0) {
        setErrorMsg(
          "Please select a Timber Species and enter a quantity (m³) greater than 0."
        );
        setSubmitting(false);
        return;
      }

      const created = await createQuotationWithLines(
        {
          customerId: Number(selectedCustomerId),
          quoteDate: quotationDate,
          validUntil,
          discountPct: Number(discountPct || 0),
          submitForApproval,
          lines: validItems.map((r) => ({
            priceListId: r.priceListId,
            speciesId: Number(r.speciesId),
            grade: r.grade || "A",
            size: r.size,
            quantityM3: Number(r.qty),
            unitPrice: Number(r.unitPrice || 0),
          })),
        },
        customerNameMap
      );

      setQuotations((prev) => [created, ...prev]);
      setBannerMsg(
        `Quotation ${created.quoteNo} (${created.status}) created for ${created.customerName}.`
      );
      setEditorMode(null);
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, "Failed to save quotation."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmConvert = async () => {
    if (!convertTarget) return;
    setPageErrorMsg("");
    try {
      await convertQuotationToOrder(convertTarget.id);
      setBannerMsg(
        `Quotation ${convertTarget.quoteNo} converted to a Sales Order.`
      );
      setConvertTarget(null);
      setViewQuoteTarget(null);
      await loadAllData();
    } catch (err) {
      setConvertTarget(null);
      setPageErrorMsg(extractApiErrorMessage(err, "Failed to convert quotation."));
    }
  };

  const handleConfirmSalesOrder = async () => {
    if (!confirmOrderTarget) return;
    setPageErrorMsg("");
    try {
      await confirmSalesOrder(confirmOrderTarget.id);
      setBannerMsg(
        `Sales Order ${confirmOrderTarget.orderNo} confirmed and stock reserved (BR-05 & BR-08 passed).`
      );
      setConfirmOrderTarget(null);
      setViewOrderTarget(null);
      await loadAllData();
    } catch (err) {
      setConfirmOrderTarget(null);
      setPageErrorMsg(extractApiErrorMessage(err, "Failed to confirm sales order."));
    }
  };

  const handleCancelSalesOrder = async () => {
    if (!cancelOrderTarget) return;
    if (!cancelReason.trim()) {
      setPageErrorMsg("A cancellation reason is required.");
      return;
    }
    setPageErrorMsg("");
    try {
      await cancelSalesOrder(cancelOrderTarget.id, cancelReason.trim());
      setBannerMsg(
        `Sales Order ${cancelOrderTarget.orderNo} cancelled and stock reservations released.`
      );
      setCancelOrderTarget(null);
      setCancelReason("");
      setViewOrderTarget(null);
      await loadAllData();
    } catch (err) {
      setCancelOrderTarget(null);
      setPageErrorMsg(extractApiErrorMessage(err, "Failed to cancel sales order."));
    }
  };

  const handleExportCsv = () => {
    if (activeTab === "SALES_ORDERS") {
      const rows = [
        [
          "Order No.",
          "Date",
          "Customer",
          "From Quote",
          "Total (LKR)",
          "Stock Status",
          "Order Status",
        ],
        ...filteredSalesOrders.map((o) => [
          o.orderNo,
          o.date,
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
        "Customer",
        "Valid Until",
        "Total (LKR)",
        "Status",
      ],
      ...filteredQuotations.map((q) => [
        q.quoteNo,
        q.date,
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

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div className={styles.headerTitleBlock}>
          <h1 className={styles.title}>
            {activeTab === "QUOTATIONS" ? "Quotations" : "Sales Orders"}
          </h1>
          <p className={styles.subtitle}>
            {activeTab === "QUOTATIONS"
              ? "Create, review, approve, and convert customer timber price quotations."
              : "Confirm customer orders, enforce credit limits & stock reservations, and track dispatch readiness."}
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
        <Callout tone="ok" title="Success">
          {bannerMsg}
        </Callout>
      )}

      {pageErrorMsg && (
        <Callout tone="crit" title="Action Blocked">
          {pageErrorMsg}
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
              <span className={styles.kpiLabel}>Pending / Sent</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueWarn}`}>
                {quoteMetrics.pending}
              </span>
              <span className={styles.kpiSub}>Awaiting approval or customer</span>
            </div>

            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Approved</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueOk}`}>
                {quoteMetrics.approved}
              </span>
              <span className={styles.kpiSub}>Ready to send or convert</span>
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

          <DataTable
            caption="Quotations"
            minWidth={960}
            empty={
              <EmptyState
                icon="file"
                title={
                  loading
                    ? "Loading quotations..."
                    : "No quotations match your search or filter criteria."
                }
              />
            }
          >
            <thead>
              <tr>
                <th scope="col">Quote No.</th>
                <th scope="col">Date &amp; Time</th>
                <th scope="col">Customer</th>
                <th scope="col">Valid Until</th>
                <th scope="col" className={tableStyles.num}>Total (LKR)</th>
                <th scope="col">Status</th>
                <th scope="col" className={tableStyles.actions}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredQuotations.map((row) => {
                const canEdit =
                  row.backendStatus === "DRAFT" || row.backendStatus === "PENDING";
                const canConvert =
                  row.backendStatus === "APPROVED" || row.backendStatus === "SENT";
                const rowTime = getFallbackQuoteTime(row.quoteNo);

                return (
                  <tr key={row.id}>
                    <td className={tableStyles.mono}>{row.quoteNo}</td>
                    <td>
                      <span className={styles.dateTimeCell}>
                        <span>{row.date}</span>
                        <span className={styles.timeSubText}>{rowTime}</span>
                      </span>
                    </td>
                    <td className={tableStyles.strong}>{row.customerName}</td>
                    <td>{row.validUntil}</td>
                    <td className={tableStyles.num}>
                      {formatAmountLkr(row.totalLkr)}
                    </td>
                    <td>
                      <Badge tone={getQuoteStatusBadgeTone(row.status)}>
                        {row.status}
                      </Badge>
                    </td>
                    <td className={tableStyles.actions}>
                      <div className={styles.actionGroup}>
                        <button
                          type="button"
                          className={styles.rowLink}
                          onClick={() => void handleOpenQuotationDetails(row)}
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

                        {row.backendStatus === "DRAFT" && (
                          <button
                            type="button"
                            className={styles.convertPillBtn}
                            onClick={() => void handleQuotationTransition(row, "SUBMIT")}
                          >
                            Submit
                          </button>
                        )}

                        {row.backendStatus === "PENDING" && (
                          <button
                            type="button"
                            className={styles.convertPillBtn}
                            onClick={() => void handleQuotationTransition(row, "APPROVE")}
                          >
                            Approve
                          </button>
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
              })}
            </tbody>
          </DataTable>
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
              <span className={styles.kpiLabel}>Draft / Processing</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueWarn}`}>
                {orderMetrics.processing}
              </span>
              <span className={styles.kpiSub}>Awaiting confirmation or production</span>
            </div>

            <div className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Confirmed / Ready</span>
              <span className={`${styles.kpiValue} ${styles.kpiValueOk}`}>
                {orderMetrics.readyForDispatch}
              </span>
              <span className={styles.kpiSub}>Cleared credit &amp; stock reserved</span>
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

          <DataTable
            caption="Sales orders"
            minWidth={1120}
            empty={
              <EmptyState
                icon="cart"
                title={
                  loading
                    ? "Loading sales orders..."
                    : "No sales orders match your search or filter criteria."
                }
              />
            }
          >
            <thead>
              <tr>
                <th scope="col">Order No.</th>
                <th scope="col">Date &amp; Time</th>
                <th scope="col">Customer</th>
                <th scope="col">From Quote</th>
                <th scope="col" className={tableStyles.num}>Total (LKR)</th>
                <th scope="col">Stock Status</th>
                <th scope="col">Order Status</th>
                <th scope="col" className={tableStyles.actions}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredSalesOrders.map((order) => (
                <tr key={order.id}>
                  <td className={tableStyles.mono}>{order.orderNo}</td>
                  <td>
                    <span className={styles.dateTimeCell}>
                      <span>{order.date}</span>
                      <span className={styles.timeSubText}>
                        {order.createdTime}
                      </span>
                    </span>
                  </td>
                  <td className={tableStyles.strong}>{order.customerName}</td>
                  <td className={tableStyles.mono}>{order.fromQuoteNo}</td>
                  <td className={tableStyles.num}>
                    {formatAmountLkr(order.totalLkr)}
                  </td>
                  <td>
                    <Badge tone={getStockBadgeTone(order.stockStatus)}>
                      {order.stockStatus}
                    </Badge>
                  </td>
                  <td>
                    <Badge tone={getOrderBadgeTone(order.orderStatus)}>
                      {order.orderStatus}
                    </Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    <div className={styles.actionGroup}>
                      <button
                        type="button"
                        className={styles.rowLink}
                        onClick={() => void handleOpenSalesOrderDetails(order)}
                      >
                        View
                      </button>

                      {order.backendStatus === "DRAFT" && (
                        <button
                          type="button"
                          className={styles.convertPillBtn}
                          onClick={() => setConfirmOrderTarget(order)}
                        >
                          Confirm
                        </button>
                      )}

                      {(order.backendStatus === "DRAFT" ||
                        order.backendStatus === "CONFIRMED") && (
                        <button
                          type="button"
                          className={styles.rowLink}
                          onClick={() => {
                            setCancelReason("");
                            setCancelOrderTarget(order);
                          }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>

          <div className={styles.workflowBar}>
            <span>
              <strong>Order Workflow:</strong> Approved Quote → Sales Order (Draft) →
              Confirm (BR-08 Credit Check &amp; BR-05 Stock Reserved) → Dispatch → Invoice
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
                    <span>Created {viewQuoteTarget.date}</span>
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

                  {viewQuoteTarget.backendStatus === "DRAFT" && (
                    <button
                      type="button"
                      className={styles.quotePrimaryBtn}
                      onClick={() =>
                        void handleQuotationTransition(viewQuoteTarget, "SUBMIT")
                      }
                    >
                      Submit for Approval
                    </button>
                  )}

                  {viewQuoteTarget.backendStatus === "PENDING" && (
                    <button
                      type="button"
                      className={styles.quotePrimaryBtn}
                      onClick={() =>
                        void handleQuotationTransition(viewQuoteTarget, "APPROVE")
                      }
                    >
                      Approve Quotation
                    </button>
                  )}

                  {viewQuoteTarget.backendStatus === "APPROVED" && (
                    <button
                      type="button"
                      className={styles.quoteSecondaryBtn}
                      onClick={() =>
                        void handleQuotationTransition(viewQuoteTarget, "SEND")
                      }
                    >
                      Send to Customer
                    </button>
                  )}

                  {(viewQuoteTarget.backendStatus === "APPROVED" ||
                    viewQuoteTarget.backendStatus === "SENT") && (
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
                  Total Volume: {viewQuoteTotalQty.toFixed(3)} m³
                </span>
                <span className={styles.quoteDetailPill}>
                  Discount: {viewQuoteTarget.discountPct}%
                </span>
                <span className={styles.quoteDetailPill}>
                  {getCustomerResponseLabel(viewQuoteTarget.status)}
                </span>
              </div>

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
                          Code: {viewQuoteCustomerProfile.customerCode}
                        </span>
                        <span>•</span>
                        <span>{viewQuoteCustomerProfile.segment}</span>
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
                    <span className={styles.customerContactLabel}>Phone</span>
                    <span className={styles.customerContactVal}>
                      {viewQuoteCustomerProfile.phoneNumbers.join(" / ") ||
                        "Not provided"}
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

              <div className={styles.quoteDetailItemsCard}>
                <div className={styles.quoteDetailItemsHead}>
                  <h3 className={styles.quoteSectionTitle}>
                    Quoted Timber Items
                  </h3>
                  <span className={styles.quoteDetailItemsCount}>
                    {loadingQuoteLines
                      ? "Loading..."
                      : `${viewQuoteLines.length} line items`}
                  </span>
                </div>

                <DataTable caption="Line items" minWidth={640} pageSize={false}>
                  <thead>
                    <tr>
                      <th scope="col">Species / Grade</th>
                      <th scope="col">Size</th>
                      <th scope="col" className={tableStyles.num}>Qty (m³)</th>
                      <th scope="col" className={tableStyles.num}>Unit Price (LKR)</th>
                      <th scope="col" className={tableStyles.num}>Total (LKR)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewQuoteLines.map((line, idx) => (
                      <tr key={line.id || idx}>
                        <td className={tableStyles.strong}>{line.speciesGrade}</td>
                        <td>{line.size}</td>
                        <td className={tableStyles.num}>{line.qtyM3.toFixed(3)}</td>
                        <td className={tableStyles.num}>{formatAmountLkr(line.unitPriceLkr)}</td>
                        <td className={tableStyles.num}>
                          {formatAmountLkr(line.totalLkr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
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
                    <span>Order Date {viewOrderTarget.date}</span>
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

                  {viewOrderTarget.backendStatus === "DRAFT" && (
                    <button
                      type="button"
                      className={styles.quotePrimaryBtn}
                      onClick={() => setConfirmOrderTarget(viewOrderTarget)}
                    >
                      Confirm &amp; Reserve Stock
                    </button>
                  )}

                  {(viewOrderTarget.backendStatus === "DRAFT" ||
                    viewOrderTarget.backendStatus === "CONFIRMED") && (
                    <button
                      type="button"
                      className={styles.quoteUndoBtn}
                      onClick={() => {
                        setCancelReason("");
                        setCancelOrderTarget(viewOrderTarget);
                      }}
                    >
                      Cancel Order
                    </button>
                  )}
                </div>
              </div>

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
                          Code: {viewedOrderCustomerProfile.customerCode}
                        </span>
                        <span>•</span>
                        <span>{viewedOrderCustomerProfile.segment}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.quoteDetailItemsCard}>
                <div className={styles.quoteDetailItemsHead}>
                  <h3 className={styles.quoteSectionTitle}>
                    Order Timber Items
                  </h3>
                  <span className={styles.quoteDetailItemsCount}>
                    {loadingOrderLines
                      ? "Loading..."
                      : `${viewOrderLines.length} line items`}
                  </span>
                </div>

                <DataTable caption="Line items" minWidth={640} pageSize={false}>
                  <thead>
                    <tr>
                      <th scope="col">Species / Grade</th>
                      <th scope="col">Size</th>
                      <th scope="col" className={tableStyles.num}>Qty (m³)</th>
                      <th scope="col" className={tableStyles.num}>Unit Price (LKR)</th>
                      <th scope="col" className={tableStyles.num}>Total (LKR)</th>
                      <th scope="col">Reservation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewOrderLines.map((line, idx) => (
                      <tr key={line.id || idx}>
                        <td className={tableStyles.strong}>{line.speciesGrade}</td>
                        <td>{line.size}</td>
                        <td className={tableStyles.num}>{line.qtyM3.toFixed(3)}</td>
                        <td className={tableStyles.num}>{formatAmountLkr(line.unitPriceLkr)}</td>
                        <td className={tableStyles.num}>
                          {formatAmountLkr(line.totalLkr)}
                        </td>
                        <td className={tableStyles.mono}>
                          {line.reservationId ? `RES-#${line.reservationId}` : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>

              {viewOrderTarget.cancelReason && (
                <div className={styles.quoteDetailNotesBar}>
                  <div className={styles.quoteDetailNotesText}>
                    <strong>Cancellation Reason:</strong>{" "}
                    {viewOrderTarget.cancelReason}
                  </div>
                </div>
              )}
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
                  ? `Quotations / Edit ${editingQuote?.quoteNo ?? ""}`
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
                      ? "Update customer, validity dates, or discount percentage."
                      : "Select customer, timber species, quantities, and pricing to create a quotation."}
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
                      placeholder="Select customer..."
                      getOptionValue={(c) => String(c.id)}
                      getOptionLabel={(c) => c.name || c.customerCode}
                      getOptionSubLabel={(c) => c.customerCode}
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
                      htmlFor="quoteDiscountPct"
                      className={styles.quoteFieldLabel}
                    >
                      Discount (%)
                    </label>
                    <input
                      id="quoteDiscountPct"
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      className={styles.quoteControl}
                      value={discountPct}
                      onChange={(e) => setDiscountPct(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {editorMode === "CREATE" && (
                <>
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

                    <DataTable caption="Quotation items" minWidth={1020} pageSize={false}>
                      <thead>
                        <tr>
                          <th scope="col">Product</th>
                          <th scope="col">Species *</th>
                          <th scope="col">Grade</th>
                          <th scope="col">Size</th>
                          <th scope="col" className={tableStyles.num}>Available (m³)</th>
                          <th scope="col" className={tableStyles.num}>Qty (m³) *</th>
                          <th scope="col" className={tableStyles.num}>Unit Price (LKR) *</th>
                          <th scope="col" className={tableStyles.num}>Total (LKR)</th>
                          <th scope="col" className={tableStyles.actions}>Remove</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((row) => {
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
                                  placeholder="Product..."
                                  getOptionValue={(o) => o}
                                  getOptionLabel={(o) => o}
                                />
                              </td>

                              <td>
                                <SearchableSelect
                                  compact
                                  value={row.speciesId}
                                  onChange={(val) =>
                                    updateItemField(row.rowId, "speciesId", val)
                                  }
                                  options={speciesList}
                                  placeholder="Select species..."
                                  getOptionValue={(s) => String(s.id)}
                                  getOptionLabel={(s) =>
                                    s.commonName || s.name || s.code
                                  }
                                  getOptionSubLabel={(s) => s.code}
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
                                  placeholder="Grade..."
                                  getOptionValue={(o) => o}
                                  getOptionLabel={(o) => `Grade ${o}`}
                                />
                              </td>

                              <td>
                                <SearchableSelect
                                  compact
                                  value={row.size}
                                  onChange={(val) =>
                                    updateItemField(row.rowId, "size", val)
                                  }
                                  options={sizeOptions}
                                  placeholder="Size..."
                                  getOptionValue={(o) => o}
                                  getOptionLabel={(o) => o}
                                />
                              </td>

                              <td className={tableStyles.num}>
                                {row.availableQty !== null
                                  ? Number(row.availableQty).toFixed(3)
                                  : "-"}
                              </td>

                              <td>
                                <div className={styles.quoteQtyBox}>
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    placeholder="0.000"
                                    aria-label="Quantity in cubic meters"
                                    value={row.qty}
                                    onChange={(e) =>
                                      handleQtyChange(row.rowId, e.target.value)
                                    }
                                  />
                                </div>
                              </td>

                              <td>
                                <div className={styles.quoteQtyBox}>
                                  <input
                                    type="number"
                                    step="100"
                                    min="0"
                                    placeholder="0.00"
                                    aria-label="Unit price in LKR"
                                    value={row.unitPrice}
                                    onChange={(e) =>
                                      handleUnitPriceChange(row.rowId, e.target.value)
                                    }
                                  />
                                </div>
                              </td>

                              <td className={tableStyles.num}>
                                {formatAmountLkr(lineTotal)}
                              </td>

                              <td className={tableStyles.actions}>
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
                    </DataTable>
                  </div>

                  <div className={styles.quoteBottomTwoCol}>
                    <div className={styles.quoteSectionCard}>
                      <h3 className={styles.quoteSectionTitle}>
                        3 Business Rules Notice
                      </h3>

                      <div className={styles.quoteStockNoteBox}>
                        <strong>BR-05 &amp; BR-08:</strong> Available stock and
                        customer credit limits are verified when the converted
                        Sales Order is confirmed. Quotations submitted for
                        approval follow <strong>BR-07</strong> (maker-checker).
                      </div>
                    </div>

                    <div className={styles.quoteSectionCard}>
                      <div className={styles.quoteSummaryRow}>
                        <span>Subtotal</span>
                        <span className={styles.quoteSummaryValue}>
                          {formatAmountLkr(subtotal)} LKR
                        </span>
                      </div>

                      <div className={styles.quoteSummaryRow}>
                        <span>Discount ({Number(discountPct || 0)}%)</span>
                        <span className={styles.quoteSummaryValue}>
                          - {formatAmountLkr(discountAmount)} LKR
                        </span>
                      </div>

                      <div className={styles.quoteSummaryTotal}>
                        <span>Grand Total (LKR)</span>
                        <span>{formatAmountLkr(grandTotal)}</span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className={styles.quoteModalFooter}>
                <span className={styles.quoteFooterHint}>
                  Review item quantities and pricing before saving.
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
                    onClick={() => void persistQuotation(false)}
                  >
                    {editorMode === "EDIT" ? "Save Changes" : "Save Draft"}
                  </button>
                  {editorMode === "CREATE" && (
                    <button
                      type="button"
                      className={styles.quotePrimaryBtn}
                      disabled={submitting}
                      onClick={() => void persistQuotation(true)}
                    >
                      Save &amp; Submit for Approval
                    </button>
                  )}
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
            ? `Convert quotation ${convertTarget.quoteNo} for ${convertTarget.customerName} (${formatAmountLkr(convertTarget.totalLkr)} LKR) into a Sales Order?`
            : ""
        }
        confirmLabel="Yes, Convert to Order"
        tone="primary"
        onConfirm={() => void handleConfirmConvert()}
      />

      {/* Confirm Sales Order (BR-05 & BR-08) */}
      <ConfirmDialog
        open={Boolean(confirmOrderTarget)}
        onClose={() => setConfirmOrderTarget(null)}
        title="Confirm Sales Order & Reserve Stock"
        description={
          confirmOrderTarget
            ? `Confirm ${confirmOrderTarget.orderNo} (${formatAmountLkr(confirmOrderTarget.totalLkr)} LKR)? This checks customer credit limits (BR-08) and reserves inventory stock (BR-05).`
            : ""
        }
        confirmLabel="Confirm Order"
        tone="primary"
        onConfirm={() => void handleConfirmSalesOrder()}
      />

      {/* Cancel Sales Order with Reason */}
      {cancelOrderTarget && (
        <div
          className={styles.quoteModalBackdrop}
          role="dialog"
          aria-modal="true"
          onClick={() => setCancelOrderTarget(null)}
        >
          <div
            className={styles.quoteModalDialog}
            style={{ maxWidth: 480 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.quoteModalTopbar}>
              <span className={styles.quoteModalTopbarLabel}>
                Cancel Sales Order / {cancelOrderTarget.orderNo}
              </span>
              <button
                type="button"
                className={styles.quoteModalCloseX}
                aria-label="Close modal"
                onClick={() => setCancelOrderTarget(null)}
              >
                ×
              </button>
            </div>
            <div className={styles.quoteModalBody}>
              <h3 className={styles.quoteSectionTitle}>
                Cancel {cancelOrderTarget.orderNo}
              </h3>
              <p className={styles.quoteModalSubtitle}>
                Any active stock reservations for this order will be released.
                Please enter a reason for cancellation:
              </p>
              <div className={styles.quoteField}>
                <label
                  htmlFor="cancelOrderReasonInput"
                  className={styles.quoteFieldLabel}
                >
                  Cancellation Reason <span className={styles.quoteReqStar}>*</span>
                </label>
                <input
                  id="cancelOrderReasonInput"
                  type="text"
                  className={styles.quoteControl}
                  placeholder="e.g., Customer requested cancellation"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
              </div>
              <div className={styles.quoteFooterActions} style={{ marginTop: 16 }}>
                <button
                  type="button"
                  className={styles.quoteSecondaryBtn}
                  onClick={() => setCancelOrderTarget(null)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className={styles.quoteUndoBtn}
                  onClick={() => void handleCancelSalesOrder()}
                >
                  Confirm Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
