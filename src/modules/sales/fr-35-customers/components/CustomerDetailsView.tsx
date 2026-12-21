"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  customerDocumentsApi,
  customersApi,
  type BackendCustomerDocument,
} from "../api/customers.api";
import { extractApiErrorMessage, useUpdateCustomer } from "../hooks/useCustomers";
import { formatDaysToPaymentTerms } from "../schemas/customer.schema";
import { Badge, type BadgeTone } from "@/shared/components/ui/Badge";
import { Button, buttonClassName } from "@/shared/components/ui/Button";
import { Callout } from "@/shared/components/ui/Callout";
import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";
import { DataTable, tableStyles } from "@/shared/components/ui/DataTable";
import { Dialog } from "@/shared/components/ui/Dialog";
import { EmptyState } from "@/shared/components/ui/EmptyState";
import { Icon } from "@/shared/components/ui/Icon";
import { SelectField, type SelectOption } from "@/shared/components/ui/SelectField";
import { TextField } from "@/shared/components/ui/TextField";

import "./CustomerListView.css";
import {
  TaxDetailsModal,
  type CustomerTaxProfile,
  type TaxAuditEntry,
  type TaxDocumentItem,
} from "./TaxDetailsModal";

const QUOTATIONS_STORAGE_KEY = "timber_quotations";

export interface CustomerHistoryLineItem {
  product: string;
  speciesGrade: string;
  size: string;
  qtyM3: number;
  unitPriceLkr: number;
  totalLkr: number;
}

export interface CustomerHistoryItem {
  id: string | number;
  date: string;
  createdTime?: string;
  validUntil?: string;
  isoDate: string;
  reference: string;
  linkedOrderNo?: string;
  fromQuoteNo?: string;
  stockStatus?: "Reserved" | "Partial" | "Released";
  type: "Quotation" | "Sales Order" | "Invoice" | "Payment";
  timberDetails: string;
  amountLkr: number;
  status:
    | "Draft"
    | "Sent"
    | "Approved"
    | "Expired"
    | "Converted"
    | "Confirmed"
    | "Processing"
    | "Ready"
    | "Completed"
    | "Unpaid"
    | "Invoiced"
    | "Received"
    | "Paid";
  notes?: string;
  items?: CustomerHistoryLineItem[];
}

export interface CustomerDetailsRecord {
  id: string | number;
  customerCode: string;
  name: string;
  idOrBrNumber: string;
  type: string;
  status: "Active" | "Inactive";
  creditLimit: number;
  outstandingBalance: number;
  availableCredit: number;
  creditStatus: string;
  paymentTerms: string;
  phone: string;
  email: string;
  address: string;
  tinOrVatNumber: string;
  taxType: string;
  taxRate: number;
  notes?: string;
  version: number;
  history: CustomerHistoryItem[];
}

interface StoredQuotationEntry {
  id?: string;
  quoteNo?: string;
  customerId?: string;
  customerName?: string;
  date?: string;
  createdTime?: string;
  isoDate?: string;
  validUntil?: string;
  totalLkr?: number;
  status?: CustomerHistoryItem["status"];
  referenceNote?: string;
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

type ActivePopup =
  | { kind: "view-tax" }
  | { kind: "edit-tax" }
  | { kind: "edit-customer" }
  | { kind: "view-history-ref"; itemId: string | number }
  | null;

const EDIT_TAX_TYPE_OPTIONS: SelectOption[] = [
  { value: "Standard VAT", label: "Standard VAT" },
  { value: "VAT Registered", label: "VAT Registered" },
  { value: "VAT", label: "VAT" },
  { value: "SVAT", label: "SVAT" },
  { value: "Non-VAT", label: "Non-VAT" },
];

const VERIFICATION_OPTIONS: SelectOption[] = [
  { value: "Verified", label: "Verified" },
  { value: "Pending", label: "Pending" },
];

const CUSTOMER_TYPE_OPTIONS: SelectOption[] = [
  { value: "Wholesaler", label: "Wholesaler" },
  { value: "Contractor", label: "Contractor" },
  { value: "Manufacturer", label: "Manufacturer" },
  { value: "Retailer", label: "Retailer" },
];

const PAYMENT_TERM_OPTIONS: SelectOption[] = [
  { value: "Payment terms: 30 days", label: "30 days" },
  { value: "Payment terms: 14 days", label: "14 days" },
  { value: "Payment terms: 7 days", label: "7 days" },
  { value: "Payment terms: Cash", label: "Cash" },
];

const DEFAULT_TIMBER_ITEMS: CustomerHistoryLineItem[] = [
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

function formatFileSize(bytes: number): string {
  const kb = Math.max(1, Math.round((bytes || 0) / 1024));
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

function mapBackendDocToTaxItem(doc: BackendCustomerDocument): TaxDocumentItem {
  const uploadedDate = doc.createdAt
    ? new Date(doc.createdAt).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";
  return {
    id: String(doc.id),
    fileName: doc.fileName,
    uploadedDate,
    sizeLabel: formatFileSize(doc.fileSize),
    uploadedBy: doc.uploadedBy || undefined,
  };
}

function formatLkr(amount: number): string {
  return `${Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} LKR`;
}

function formatAmountOnly(amount: number): string {
  return Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getCurrentFormattedTime(): string {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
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

function getHistoryBadgeTone(
  status: CustomerHistoryItem["status"]
): BadgeTone {
  switch (status) {
    case "Confirmed":
    case "Approved":
    case "Converted":
    case "Ready":
    case "Completed":
    case "Received":
    case "Paid":
      return "ok";
    case "Unpaid":
    case "Expired":
      return "crit";
    case "Invoiced":
    case "Sent":
    case "Processing":
      return "warn";
    case "Draft":
    default:
      return "neutral";
  }
}

function getCustomerResponseLabel(status: CustomerHistoryItem["status"]): string {
  switch (status) {
    case "Approved":
    case "Converted":
      return "Approved by Customer";
    case "Expired":
      return "Validity Expired";
    case "Draft":
      return "Draft (Not Sent)";
    case "Sent":
    default:
      return "Awaiting Approval";
  }
}

function parseCustomerMetaFromHoldReason(rawHoldReason?: string | null): {
  idOrBrNumber: string;
  taxType: string;
  taxRate: number;
  tinOrVatNumber: string;
  notes: string;
} {
  let idOrBrNumber = "-";
  let taxType = "VAT Registered";
  let taxRate = 18;
  let tinOrVatNumber = "-";
  const plainNotes: string[] = [];

  if (rawHoldReason && rawHoldReason.trim()) {
    const parts = rawHoldReason
      .split("|")
      .map((p) => p.trim())
      .filter(Boolean);

    for (const part of parts) {
      if (part.startsWith("ID/BR:")) {
        idOrBrNumber = part.replace("ID/BR:", "").trim() || "-";
      } else if (part.startsWith("Tax:")) {
        const taxText = part.replace("Tax:", "").trim();
        const match = taxText.match(/^(.+?)\s*\(([\d.]+)%\)$/);
        if (match) {
          taxType = match[1].trim();
          taxRate = Number(match[2]) || 0;
        } else if (taxText) {
          taxType = taxText;
        }
      } else if (part.startsWith("TIN/VAT:")) {
        tinOrVatNumber = part.replace("TIN/VAT:", "").trim() || "-";
      } else {
        plainNotes.push(part);
      }
    }
  }

  return {
    idOrBrNumber,
    taxType,
    taxRate,
    tinOrVatNumber,
    notes: plainNotes.join(" | "),
  };
}

function mergeStoredQuotationsWithCustomer(
  customer: CustomerDetailsRecord
): CustomerDetailsRecord {
  if (typeof window === "undefined") return customer;

  try {
    const raw = window.localStorage.getItem(QUOTATIONS_STORAGE_KEY);
    if (!raw) return customer;

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return customer;

    const cleanCustId = String(customer.id).trim().toLowerCase();
    const cleanCustCode = customer.customerCode.trim().toLowerCase();
    const cleanCustName = customer.name.trim().toLowerCase();

    const matchingQuotes = (parsed as StoredQuotationEntry[]).filter((q) => {
      const qCustId = String(q.customerId || "").trim().toLowerCase();
      const qCustName = String(q.customerName || "").trim().toLowerCase();
      return (
        (qCustId && (qCustId === cleanCustId || qCustId === cleanCustCode)) ||
        (qCustName && qCustName === cleanCustName)
      );
    });

    if (matchingQuotes.length === 0) return customer;

    const existingByRef = new Map(
      customer.history.map((h) => [h.reference.toLowerCase(), h])
    );

    const convertedHistoryEntries: CustomerHistoryItem[] = matchingQuotes
      .filter((q) => Boolean(q.quoteNo))
      .map((q, index) => {
        const refNo = String(q.quoteNo);
        const existing = existingByRef.get(refNo.toLowerCase());

        const mappedItems: CustomerHistoryLineItem[] =
          q.items && q.items.length > 0
            ? q.items.map((it) => {
                const qtyM3 = Number(it.qty || 0);
                const unitPriceLkr = Number(it.unitPrice || 0);
                const totalLkr =
                  it.lineTotal !== undefined
                    ? Number(it.lineTotal)
                    : qtyM3 * unitPriceLkr;
                const specLabel = [it.species, it.grade]
                  .filter((v) => v && v !== "-")
                  .join(" / ");
                return {
                  product: it.productType || "Sawn Timber",
                  speciesGrade: specLabel || "Teak / Grade A",
                  size: it.size && it.size !== "-" ? it.size : "2 × 4 in",
                  qtyM3,
                  unitPriceLkr,
                  totalLkr,
                };
              })
            : existing?.items || DEFAULT_TIMBER_ITEMS;

        const firstItem = mappedItems[0];
        const summaryTimber = firstItem
          ? `${firstItem.product} (${firstItem.speciesGrade}) • ${firstItem.size}`
          : existing?.timberDetails || "Sawn Timber • 2 × 4 in";

        return {
          id: q.id || `stored-q-${refNo}-${index}`,
          date: q.date || existing?.date || "01 Dec 2026",
          createdTime: q.createdTime || existing?.createdTime || "10:00 AM",
          validUntil: q.validUntil || existing?.validUntil || "15 Dec 2026",
          isoDate: q.isoDate || existing?.isoDate || "2026-12-01",
          reference: refNo,
          linkedOrderNo: existing?.linkedOrderNo,
          type: "Quotation",
          timberDetails: summaryTimber,
          amountLkr: Number(q.totalLkr ?? existing?.amountLkr ?? 0),
          status: q.status || existing?.status || "Sent",
          notes:
            q.referenceNote ||
            existing?.notes ||
            "Customer requested delivery immediately after sales order confirmation.",
          items: mappedItems,
        };
      });

    const newEntriesMap = new Map<string, CustomerHistoryItem>();
    convertedHistoryEntries.forEach((entry) => {
      newEntriesMap.set(entry.reference.toLowerCase(), entry);
    });

    const restHistory = customer.history.filter(
      (h) => !newEntriesMap.has(h.reference.toLowerCase())
    );

    const combinedHistory = [
      ...convertedHistoryEntries,
      ...restHistory,
    ].sort((a, b) => (b.isoDate || "").localeCompare(a.isoDate || ""));

    return {
      ...customer,
      history: combinedHistory,
    };
  } catch {
    return customer;
  }
}

function EditTaxPopup({
  open,
  taxProfile,
  saving,
  onClose,
  onUploadDoc,
  onDeleteDoc,
  onSave,
}: {
  open: boolean;
  taxProfile: CustomerTaxProfile;
  saving?: boolean;
  onClose: () => void;
  onUploadDoc: (file: File) => Promise<void>;
  onDeleteDoc: (docId: string) => Promise<void>;
  onSave: (updated: {
    taxType: string;
    tinOrVatNumber: string;
    applicableTaxRate: number;
    registeredLegalEntityName: string;
    svatRegistrationNo: string;
    effectiveRegistrationDate: string;
    verificationStatus: string;
  }) => void | Promise<void>;
}) {
  const [taxType, setTaxType] = useState(taxProfile.taxType);
  const [tinOrVatNumber, setTinOrVatNumber] = useState(
    taxProfile.tinOrVatNumber
  );
  const [applicableTaxRate, setApplicableTaxRate] = useState(
    String(taxProfile.applicableTaxRate)
  );
  const [registeredLegalEntityName, setRegisteredLegalEntityName] = useState(
    taxProfile.registeredLegalEntityName
  );
  const [svatRegistrationNo, setSvatRegistrationNo] = useState(
    taxProfile.svatRegistrationNo
  );
  const [effectiveRegistrationDate, setEffectiveRegistrationDate] = useState(
    taxProfile.effectiveRegistrationDate
  );
  const [verificationStatus, setVerificationStatus] = useState(
    taxProfile.verificationStatus
  );
  const [docBusy, setDocBusy] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const [syncedTax, setSyncedTax] = useState({ open, taxProfile });
  if (syncedTax.open !== open || syncedTax.taxProfile !== taxProfile) {
    setSyncedTax({ open, taxProfile });
    if (open) {
      setTaxType(taxProfile.taxType);
      setTinOrVatNumber(taxProfile.tinOrVatNumber);
      setApplicableTaxRate(String(taxProfile.applicableTaxRate));
      setRegisteredLegalEntityName(taxProfile.registeredLegalEntityName);
      setSvatRegistrationNo(taxProfile.svatRegistrationNo);
      setEffectiveRegistrationDate(taxProfile.effectiveRegistrationDate);
      setVerificationStatus(taxProfile.verificationStatus);
      setDocError(null);
    }
  }

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setDocError(null);
    setDocBusy(true);
    try {
      await onUploadDoc(file);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setDocBusy(false);
    }
  };

  const handleRemoveDocument = async (docId: string) => {
    setDocError(null);
    setDocBusy(true);
    try {
      await onDeleteDoc(docId);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDocBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onSave({
      taxType: taxType.trim() || "Standard VAT",
      tinOrVatNumber: tinOrVatNumber.trim() || "-",
      applicableTaxRate: Math.max(0, Number(applicableTaxRate) || 0),
      registeredLegalEntityName:
        registeredLegalEntityName.trim() || taxProfile.customerName,
      svatRegistrationNo: svatRegistrationNo.trim() || "Not Applicable",
      effectiveRegistrationDate:
        effectiveRegistrationDate.trim() || "-",
      verificationStatus,
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={`Customers / ${taxProfile.customerCode} / Edit Tax Details`}
      title={
        <span className="tax-title-line">
          <span>Edit Tax Details</span>
          <Badge tone="ok">
            {taxProfile.registrationBadge || "VAT Registered"}
          </Badge>
        </span>
      }
      description={`${taxProfile.customerCode} • ${taxProfile.customerName} • ID/BR - ${taxProfile.idOrBrNumber} • ${taxProfile.customerType}`}
      footerStart={
        <span className="edit-tax-footer-note">
          {taxProfile.documents.length} document(s) stored in database
        </span>
      }
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving || docBusy}>
            Cancel
          </Button>
          <Button type="submit" form="edit-tax-form" variant="primary" disabled={saving || docBusy}>
            {saving ? "Saving..." : "Save Tax Details"}
          </Button>
        </>
      }
    >
      <form id="edit-tax-form" onSubmit={handleSubmit} className="edit-tax-grid">
        <div className="tax-section-card">
          <h3 className="tax-section-title">
            Tax Registration &amp; Rate Settings
          </h3>

          <div className="tax-sub-grid">
            <SelectField
              id="editTaxType"
              label="Tax Type"
              options={EDIT_TAX_TYPE_OPTIONS}
              value={taxType}
              onChange={(e) => setTaxType(e.target.value)}
            />

            <TextField
              id="editTinNumber"
              label="TIN / VAT Number"
              type="text"
              value={tinOrVatNumber}
              onChange={(e) => setTinOrVatNumber(e.target.value)}
            />
          </div>

          <div className="tax-sub-grid">
            <TextField
              id="editTaxRate"
              label="Applicable Tax Rate (%)"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={applicableTaxRate}
              onChange={(e) => setApplicableTaxRate(e.target.value)}
            />

            <SelectField
              id="editVerificationStatus"
              label="Verification Status"
              options={VERIFICATION_OPTIONS}
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value)}
            />
          </div>

          <TextField
            id="editLegalEntity"
            label="Registered Legal Entity Name"
            type="text"
            value={registeredLegalEntityName}
            onChange={(e) => setRegisteredLegalEntityName(e.target.value)}
          />

          <div className="tax-sub-grid">
            <TextField
              id="editSvatNo"
              label="SVAT Registration No."
              type="text"
              value={svatRegistrationNo}
              onChange={(e) => setSvatRegistrationNo(e.target.value)}
            />

            <TextField
              id="editRegDate"
              label="Effective Registration Date"
              type="text"
              value={effectiveRegistrationDate}
              onChange={(e) => setEffectiveRegistrationDate(e.target.value)}
            />
          </div>
        </div>

        <div className="tax-section-card">
          <div className="tax-section-header">
            <h3 className="tax-section-title">
              Tax Certificates &amp; Documents
            </h3>
            <label className="add-cust-upload-trigger">
              <span
                className={buttonClassName({
                  variant: "secondary",
                  size: "sm",
                })}
              >
                {docBusy ? "Uploading..." : "+ Upload Document"}
              </span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                disabled={docBusy}
                onChange={(e) => void handleUploadDocument(e)}
                style={{ display: "none" }}
              />
            </label>
          </div>

          {docError && (
            <Callout tone="crit" title="Document Error">
              {docError}
            </Callout>
          )}

          <div className="edit-tax-doc-scroll">
            {taxProfile.documents.length === 0 ? (
              <div className="tax-doc-meta">
                No tax documents attached for this customer.
              </div>
            ) : (
              taxProfile.documents.map((doc) => (
                <div key={doc.id} className="tax-doc-row">
                  <div>
                    <div className="tax-doc-name">{doc.fileName}</div>
                    <div className="tax-doc-meta">
                      Uploaded on {doc.uploadedDate} • {doc.sizeLabel}
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={docBusy}
                    onClick={() => void handleRemoveDocument(doc.id)}
                  >
                    Delete
                  </Button>
                </div>
              ))
            )}
          </div>

          <Callout tone="info">
            Documents are stored directly in the PostgreSQL database and stay
            available across sessions.
          </Callout>
        </div>
      </form>
    </Dialog>
  );
}

function EditCustomerPopup({
  open,
  customer,
  latestDocName,
  saving,
  onClose,
  onSave,
}: {
  open: boolean;
  customer: CustomerDetailsRecord;
  latestDocName?: string;
  saving?: boolean;
  onClose: () => void;
  onSave: (updated: {
    name: string;
    idOrBrNumber: string;
    type: string;
    status: "Active" | "Inactive";
    phone: string;
    email: string;
    address: string;
    taxType: string;
    tinOrVatNumber: string;
    taxRate: number;
    pendingFile?: File;
    creditLimit: number;
    paymentTerms: string;
    notes: string;
  }) => void | Promise<void>;
}) {
  const [name, setName] = useState(customer.name);
  const [idOrBrNumber, setIdOrBrNumber] = useState(customer.idOrBrNumber);
  const [type, setType] = useState(customer.type);
  const [status, setStatus] = useState<"Active" | "Inactive">(customer.status);
  const [phone, setPhone] = useState(customer.phone);
  const [email, setEmail] = useState(customer.email);
  const [address, setAddress] = useState(customer.address);
  const [taxType, setTaxType] = useState(customer.taxType || "VAT Registered");
  const [tinOrVatNumber, setTinOrVatNumber] = useState(
    customer.tinOrVatNumber
  );
  const [taxRate, setTaxRate] = useState(String(customer.taxRate ?? 18));
  const [pendingFile, setPendingFile] = useState<File | undefined>(undefined);
  const [creditLimit, setCreditLimit] = useState(String(customer.creditLimit));
  const [paymentTerms, setPaymentTerms] = useState(customer.paymentTerms);
  const [notes, setNotes] = useState(customer.notes || "");

  const [syncedEdit, setSyncedEdit] = useState({ open, customer });
  if (syncedEdit.open !== open || syncedEdit.customer !== customer) {
    setSyncedEdit({ open, customer });
    if (open) {
      setName(customer.name);
      setIdOrBrNumber(customer.idOrBrNumber);
      setType(customer.type);
      setStatus(customer.status);
      setPhone(customer.phone);
      setEmail(customer.email);
      setAddress(customer.address);
      setTaxType(customer.taxType || "VAT Registered");
      setTinOrVatNumber(customer.tinOrVatNumber);
      setTaxRate(String(customer.taxRate ?? 18));
      setPendingFile(undefined);
      setCreditLimit(String(customer.creditLimit));
      setPaymentTerms(customer.paymentTerms);
      setNotes(customer.notes || "");
    }
  }

  const parsedCreditLimit = Math.max(0, Number(creditLimit) || 0);
  const previewAvailable = Math.max(
    0,
    parsedCreditLimit - customer.outstandingBalance
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingFile(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onSave({
      name: name.trim() || customer.name,
      idOrBrNumber: idOrBrNumber.trim() || "-",
      type: type.trim() || "Wholesaler",
      status,
      phone: phone.trim() || "-",
      email: email.trim() || "-",
      address: address.trim() || "-",
      taxType: taxType.trim() || "VAT Registered",
      tinOrVatNumber: tinOrVatNumber.trim() || "-",
      taxRate: Math.max(0, Number(taxRate) || 0),
      pendingFile,
      creditLimit: parsedCreditLimit,
      paymentTerms: paymentTerms.trim() || "Payment terms: 30 days",
      notes: notes.trim(),
    });
  };

  const activeDocName = pendingFile?.name || latestDocName;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={`Customers / ${customer.customerCode} / Edit Customer`}
      title={
        <span className="tax-title-line">
          <span>Edit Customer</span>
          <Badge tone="neutral">{customer.customerCode}</Badge>
        </span>
      }
      description="Update customer profile information, tax configuration, and approved credit limit."
      footerStart={
        <span className="edit-tax-footer-note">
          Record version: {customer.version}
        </span>
      }
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="edit-customer-form" variant="primary" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </>
      }
    >
      <form
        id="edit-customer-form"
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
      >
        <div className="edit-cust-section">
          <div className="edit-cust-section-head">
            <h3 className="edit-cust-section-title">
              1 Customer Information
            </h3>
            <span className="edit-cust-optional">* Required fields</span>
          </div>

          <div className="edit-cust-info-row">
            <TextField
              id="editCustCode"
              label="Customer Code"
              type="text"
              disabled
              value={customer.customerCode}
            />

            <TextField
              id="editCustName"
              label="Customer Name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <TextField
              id="editCustIdBr"
              label="ID/BR Number"
              type="text"
              value={idOrBrNumber}
              onChange={(e) => setIdOrBrNumber(e.target.value)}
            />

            <SelectField
              id="editCustType"
              label="Customer Type"
              required
              options={CUSTOMER_TYPE_OPTIONS}
              value={type}
              onChange={(e) => setType(e.target.value)}
            />

            <div style={{ paddingBottom: "4px" }}>
              <span className="tax-field-label">Status</span>
              <span className="edit-cust-checkbox-wrap">
                <input
                  type="checkbox"
                  checked={status === "Active"}
                  onChange={(e) =>
                    setStatus(e.target.checked ? "Active" : "Inactive")
                  }
                />
                <span>Active</span>
              </span>
            </div>
          </div>
        </div>

        <div className="edit-cust-two-col">
          <div className="edit-cust-section">
            <h3 className="edit-cust-section-title">2 Contact Details</h3>

            <TextField
              id="editCustPhone"
              label="Phone Number"
              type="text"
              required
              icon="smartphone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <TextField
              id="editCustEmail"
              label="Email Address"
              type="email"
              icon="mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <TextField
              id="editCustAddress"
              label="Address"
              type="text"
              icon="mapPin"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="edit-cust-section">
            <h3 className="edit-cust-section-title">
              3 Business &amp; Tax Details
            </h3>

            <div className="tax-sub-grid">
              <SelectField
                id="editCustTaxType"
                label="Tax Type"
                options={EDIT_TAX_TYPE_OPTIONS}
                value={taxType}
                onChange={(e) => setTaxType(e.target.value)}
              />

              <TextField
                id="editCustTaxNo"
                label="Tax/VAT Number"
                type="text"
                value={tinOrVatNumber}
                onChange={(e) => setTinOrVatNumber(e.target.value)}
              />
            </div>

            <div className="edit-cust-rate-doc-grid">
              <div>
                <label htmlFor="editCustTaxRate" className="tax-field-label">
                  Tax Rate
                </label>
                <div className="edit-cust-rate-box">
                  <input
                    id="editCustTaxRate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                  />
                  <span>%</span>
                </div>
              </div>

              <div className="edit-cust-doc-control">
                <span className="tax-field-label" style={{ marginBottom: 0 }}>
                  Documents
                </span>
                <label
                  className="add-cust-upload-trigger"
                  title={activeDocName || "Upload tax certificate"}
                >
                  <span
                    className={buttonClassName({
                      variant: "secondary",
                      fullWidth: true,
                    })}
                  >
                    <span>
                      {activeDocName ? "Upload New Document" : "Upload Document"}
                    </span>
                    <Icon name="arrowUpRight" size={15} />
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />
                </label>

                {activeDocName && (
                  <div className="edit-cust-doc-chip" title={activeDocName}>
                    <span className="edit-cust-doc-chip-name">
                      {activeDocName}
                    </span>
                    <Badge tone={pendingFile ? "ok" : "neutral"}>
                      {pendingFile ? "Ready to upload" : "Saved"}
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="edit-cust-two-col">
          <div className="edit-cust-section">
            <h3 className="edit-cust-section-title">4 Credit Settings</h3>

            <TextField
              id="editCustCredit"
              label="Credit Limit (LKR)"
              type="number"
              min="0"
              step="100"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
            />

            <SelectField
              id="editCustTerms"
              label="Payment Terms"
              options={PAYMENT_TERM_OPTIONS}
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
            />

            <div className="edit-cust-helper">
              <div>
                Current Outstanding:{" "}
                <strong>{formatLkr(customer.outstandingBalance)}</strong> •
                Available Credit:{" "}
                <strong>{formatLkr(previewAvailable)}</strong>
              </div>
              <div>
                Credit limit changes apply immediately to pending sales orders.
              </div>
            </div>
          </div>

          <div className="edit-cust-section">
            <div className="edit-cust-section-head">
              <h3 className="edit-cust-section-title">5 Notes</h3>
              <span className="edit-cust-optional">Optional</span>
            </div>

            <textarea
              id="editCustNotes"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="add-cust-textarea"
            />

            <span className="edit-cust-helper">For internal use only.</span>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

function LinkedQuoteOrderDetailsModal({
  item,
  customer,
  onClose,
  onDownload,
  onSendToCustomer,
  onRequestConvert,
  onRequestUndoConvert,
}: {
  item: CustomerHistoryItem | null;
  customer: CustomerDetailsRecord;
  onClose: () => void;
  onDownload: (entry: CustomerHistoryItem) => void;
  onSendToCustomer: (entry: CustomerHistoryItem) => void;
  onRequestConvert: (entry: CustomerHistoryItem) => void;
  onRequestUndoConvert: (entry: CustomerHistoryItem) => void;
}) {
  if (!item) return null;

  const isQuotation = item.type === "Quotation";
  const isSalesOrder = item.type === "Sales Order";
  const lineItems =
    item.items && item.items.length > 0 ? item.items : DEFAULT_TIMBER_ITEMS;
  const totalQtyM3 = lineItems.reduce((sum, row) => sum + row.qtyM3, 0);
  const createdTime = item.createdTime || "09:52 AM";
  const folderLabel = isQuotation
    ? "Quotations"
    : isSalesOrder
    ? "Sales Orders"
    : item.type === "Invoice"
    ? "Invoices"
    : "Payments";

  return (
    <div
      className="ref-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="linked-quote-order-modal-title"
      onClick={onClose}
    >
      <div
        className="ref-modal-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ref-modal-topbar">
          <span className="ref-modal-topbar-label">
            {folderLabel} / {item.reference}
          </span>
          <button
            type="button"
            className="ref-modal-close-x"
            aria-label="Close modal"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="ref-modal-body">
          <div className="ref-modal-header-top">
            <div>
              <div className="ref-modal-title-row">
                <h2
                  id="linked-quote-order-modal-title"
                  className="ref-modal-title"
                >
                  {item.reference}
                </h2>
                <Badge tone={getHistoryBadgeTone(item.status)}>
                  Status: {item.status}
                </Badge>
                {item.linkedOrderNo && (
                  <span className="ref-modal-sub-badge">
                    Order: {item.linkedOrderNo}
                  </span>
                )}
                {item.fromQuoteNo && (
                  <span className="ref-modal-sub-badge">
                    From Quote: {item.fromQuoteNo}
                  </span>
                )}
              </div>

              <div className="ref-modal-meta-line">
                <span>{customer.name}</span>
                <span>•</span>
                <span>
                  Created {item.date} at {createdTime}
                </span>
                {item.validUntil && (
                  <>
                    <span>•</span>
                    <span>Valid until {item.validUntil}</span>
                  </>
                )}
              </div>
            </div>

            <div className="ref-modal-actions">
              <button
                type="button"
                className="ref-modal-secondary-btn"
                onClick={() => onDownload(item)}
              >
                Download Document
              </button>

              {isQuotation && (
                <>
                  <button
                    type="button"
                    className="ref-modal-secondary-btn"
                    onClick={() => onSendToCustomer(item)}
                  >
                    Send to Customer
                  </button>

                  {item.status === "Converted" ? (
                    <button
                      type="button"
                      className="ref-modal-secondary-btn"
                      onClick={() => onRequestUndoConvert(item)}
                    >
                      Undo Conversion
                    </button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => onRequestConvert(item)}
                    >
                      Convert to Order
                    </Button>
                  )}
                </>
              )}

              {!isQuotation && (
                <button
                  type="button"
                  className="ref-modal-secondary-btn"
                  onClick={onClose}
                >
                  Close
                </button>
              )}
            </div>
          </div>

          <div className="ref-modal-pills-row">
            <span className="ref-modal-pill">
              Stock: {totalQtyM3.toFixed(2)} m³{" "}
              {item.stockStatus || "Reserved"}
            </span>
            {isQuotation ? (
              <span className="ref-modal-pill">
                Customer Response: {getCustomerResponseLabel(item.status)}
              </span>
            ) : (
              <span className="ref-modal-pill">Type: {item.type}</span>
            )}
          </div>

          {/* Customer Profile Card */}
          <div className="ref-customer-card">
            <div className="ref-customer-top">
              <div className="ref-customer-identity">
                <div className="ref-customer-avatar">
                  {getCustomerInitials(customer.name)}
                </div>
                <div>
                  <h3 className="ref-customer-name">{customer.name}</h3>
                  <div className="ref-customer-tags">
                    <span className="ref-customer-id-badge">
                      ID / BR: {customer.idOrBrNumber}
                    </span>
                    <span>•</span>
                    <span>{customer.type}</span>
                    <span>•</span>
                    <span>{customer.customerCode}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="ref-customer-contact-grid">
              <div className="ref-customer-contact-item">
                <span className="ref-customer-contact-label">Address</span>
                <span className="ref-customer-contact-val">
                  {customer.address}
                </span>
              </div>

              <div className="ref-customer-contact-item">
                <span className="ref-customer-contact-label">
                  Phone Numbers
                </span>
                <span className="ref-customer-contact-val">
                  {customer.phone || "Not provided"}
                </span>
              </div>

              <div className="ref-customer-contact-item">
                <span className="ref-customer-contact-label">Email</span>
                <span className="ref-customer-contact-val">
                  {customer.email || "Not provided"}
                </span>
              </div>
            </div>
          </div>

          {/* Summary Grid */}
          <div className="ref-summary-grid">
            <div className="ref-summary-cell">
              <span className="ref-summary-label">Customer</span>
              <span className="ref-summary-value">{customer.name}</span>
              <span className="ref-summary-sub">
                {customer.idOrBrNumber} • {customer.type}
              </span>
            </div>

            <div className="ref-summary-cell">
              <span className="ref-summary-label">Created Date &amp; Time</span>
              <span className="ref-summary-value">{item.date}</span>
              <span className="ref-summary-sub">Created at {createdTime}</span>
            </div>

            <div className="ref-summary-cell">
              <span className="ref-summary-label">
                {isQuotation ? "Valid Until" : "Status"}
              </span>
              <span className="ref-summary-value">
                {isQuotation ? item.validUntil || "30 Nov 2026" : item.status}
              </span>
              <span className="ref-summary-sub">
                {isQuotation ? "14 days validity" : item.type}
              </span>
            </div>

            <div className="ref-summary-cell">
              <span className="ref-summary-label">Total Amount</span>
              <span className="ref-summary-value">
                {formatAmountOnly(item.amountLkr)} LKR
              </span>
              <span className="ref-summary-sub">Inclusive of taxes</span>
            </div>
          </div>

          {/* Scroll-Free Expanded Items Table */}
          <div className="ref-items-card">
            <div className="ref-items-head">
              <h3 className="ref-items-title">
                {isQuotation
                  ? "Quoted Timber Items"
                  : isSalesOrder
                  ? "Order Timber Items"
                  : `${item.type} Timber Items`}
              </h3>
              <span className="ref-items-count">
                {lineItems.length} line items
              </span>
            </div>

            <DataTable caption={`${item.type} ${item.reference} items`} minWidth={640} pageSize={false}>
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Species / Grade</th>
                  <th scope="col">Size</th>
                  <th scope="col" className={tableStyles.num}>Qty (m³)</th>
                  <th scope="col" className={tableStyles.num}>Unit Price (LKR)</th>
                  <th scope="col" className={tableStyles.num}>Total (LKR)</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((line, idx) => (
                  <tr key={`${line.product}-${item.reference}-${idx}`}>
                    <td>{line.product}</td>
                    <td>{line.speciesGrade}</td>
                    <td>{line.size}</td>
                    <td className={tableStyles.num}>{line.qtyM3.toFixed(2)}</td>
                    <td className={tableStyles.num}>{formatAmountOnly(line.unitPriceLkr)}</td>
                    <td className={`${tableStyles.num} ${tableStyles.strong}`}>
                      {formatAmountOnly(line.totalLkr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </div>

          <div className="ref-notes-bar">
            <div className="ref-notes-text">
              <strong>Internal Notes:</strong>{" "}
              {item.notes ||
                "Customer requested delivery immediately after sales order confirmation."}
            </div>
            <div className="ref-prepared-by">
              Prepared by: <strong>Sales Officer</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CustomerDetailsView({
  customerId,
  basePath = "/sales/customers",
}: {
  customerId: string;
  basePath?: string;
}) {
  const { updateCustomer, updating, error: updateError } = useUpdateCustomer();
  const [customer, setCustomer] = useState<CustomerDetailsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchRef, setSearchRef] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [popup, setPopup] = useState<ActivePopup>(null);
  const [statusBanner, setStatusBanner] = useState("");
  const [convertConfirmItem, setConvertConfirmItem] =
    useState<CustomerHistoryItem | null>(null);
  const [undoConfirmItem, setUndoConfirmItem] =
    useState<CustomerHistoryItem | null>(null);

  const [dbDocuments, setDbDocuments] = useState<TaxDocumentItem[]>([]);
  const [auditLog, setAuditLog] = useState<TaxAuditEntry[]>([]);
  const [taxMetaOverrides, setTaxMetaOverrides] = useState<{
    registeredLegalEntityName?: string;
    svatRegistrationNo?: string;
    effectiveRegistrationDate?: string;
    verificationStatus?: string;
    lastChecked?: string;
  }>({});

  const backHref = basePath.endsWith("/") ? basePath.slice(0, -1) : basePath;

  const loadDocuments = useCallback(async () => {
    try {
      const docs = await customerDocumentsApi.listDocuments(customerId);
      setDbDocuments(docs.map(mapBackendDocToTaxItem));
    } catch {
      setDbDocuments([]);
    }
  }, [customerId]);

  const fetchCustomer = useCallback(async (): Promise<CustomerDetailsRecord> => {
    const row = await customersApi.getCustomer(customerId);
    const meta = parseCustomerMetaFromHoldReason(row.holdReason);
    const creditLimit = Number(row.creditLimit ?? 0);
    const outstandingBalance = 0;
    const availableCredit = Math.max(0, creditLimit - outstandingBalance);
    const creditStatus = row.onHold
      ? "On Hold"
      : creditLimit <= 0
      ? "Cash / No credit limit"
      : "Within credit limit";

    const baseRecord: CustomerDetailsRecord = {
      id: row.id,
      customerCode: row.customerCode,
      name: row.name || "Unnamed Customer",
      idOrBrNumber:
        meta.idOrBrNumber !== "-" ? meta.idOrBrNumber : row.contactName || "-",
      type: row.type || "Retailer",
      status: row.onHold ? "Inactive" : "Active",
      creditLimit,
      outstandingBalance,
      availableCredit,
      creditStatus,
      paymentTerms: formatDaysToPaymentTerms(row.paymentTermsDays),
      phone: row.phone || "-",
      email: row.email || "-",
      address: row.address || "-",
      tinOrVatNumber: meta.tinOrVatNumber,
      taxType: meta.taxType,
      taxRate: meta.taxRate,
      notes: meta.notes,
      version: row.version ?? 0,
      history: [],
    };
    return mergeStoredQuotationsWithCustomer(baseRecord);
  }, [customerId]);

  const loadCustomer = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [custData] = await Promise.all([fetchCustomer(), loadDocuments()]);
      setCustomer(custData);
    } catch (err) {
      setLoadError(extractApiErrorMessage(err, "Failed to load customer details."));
    } finally {
      setLoading(false);
    }
  }, [fetchCustomer, loadDocuments]);

  useEffect(() => {
    let active = true;
    void (async () => {
      setLoadError(null);
      try {
        const [data] = await Promise.all([fetchCustomer(), loadDocuments()]);
        if (!active) return;
        setCustomer(data);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setLoadError(extractApiErrorMessage(err, "Failed to load customer details."));
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchCustomer, loadDocuments]);

  const resolvedTaxProfile: CustomerTaxProfile = useMemo(() => {
    if (!customer) {
      return {
        customerId,
        customerCode: "",
        customerName: "",
        idOrBrNumber: "-",
        customerType: "",
        registrationBadge: "VAT Registered",
        taxType: "Standard VAT",
        tinOrVatNumber: "-",
        applicableTaxRate: 0,
        verificationStatus: "Verified",
        lastChecked: "-",
        registeredLegalEntityName: "",
        svatRegistrationNo: "Not Applicable",
        effectiveRegistrationDate: "-",
        documents: [],
        auditLog: [],
      };
    }

    return {
      customerId: customer.id,
      customerCode: customer.customerCode,
      customerName: customer.name,
      idOrBrNumber: customer.idOrBrNumber,
      customerType: customer.type,
      registrationBadge:
        customer.taxType === "SVAT"
          ? "SVAT Registered"
          : customer.taxType.toLowerCase().includes("non-vat")
          ? "Non-VAT"
          : "VAT Registered",
      taxType: customer.taxType,
      tinOrVatNumber: customer.tinOrVatNumber,
      applicableTaxRate: customer.taxRate,
      verificationStatus: taxMetaOverrides.verificationStatus || "Verified",
      lastChecked:
        taxMetaOverrides.lastChecked ||
        new Date().toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
      registeredLegalEntityName:
        taxMetaOverrides.registeredLegalEntityName || customer.name,
      svatRegistrationNo: taxMetaOverrides.svatRegistrationNo || "Not Applicable",
      effectiveRegistrationDate:
        taxMetaOverrides.effectiveRegistrationDate || "-",
      documents: dbDocuments,
      auditLog,
    };
  }, [customer, customerId, dbDocuments, auditLog, taxMetaOverrides]);

  const activeHistoryItem = useMemo(() => {
    if (!customer || popup?.kind !== "view-history-ref") return null;
    return (
      customer.history.find(
        (entry) => String(entry.id) === String(popup.itemId)
      ) ?? null
    );
  }, [customer, popup]);

  const filteredHistory = useMemo(() => {
    if (!customer) return [];
    const q = searchRef.trim().toLowerCase();
    return customer.history.filter((item) => {
      const matchesRef =
        !q ||
        item.reference.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.timberDetails.toLowerCase().includes(q);

      const matchesFrom = !fromDate || item.isoDate >= fromDate;
      const matchesTo = !toDate || item.isoDate <= toDate;

      return matchesRef && matchesFrom && matchesTo;
    });
  }, [customer, searchRef, fromDate, toDate]);

  const handleResetFilters = () => {
    setSearchRef("");
    setFromDate("");
    setToDate("");
  };

  const handleDownloadHistoryDocument = (entry: CustomerHistoryItem) => {
    if (!customer) return;
    const rows = [
      ["Document Type", entry.type],
      ["Reference No.", entry.reference],
      ["Date", entry.date],
      ["Time", entry.createdTime || "09:52 AM"],
      ["Customer", customer.name],
      ["Customer Code", customer.customerCode],
      ["ID / BR", customer.idOrBrNumber],
      ["Status", entry.status],
      ["Amount (LKR)", formatAmountOnly(entry.amountLkr)],
    ];

    const csv = rows
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${entry.reference}-document.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusBanner(`Downloaded document for ${entry.reference}.`);
  };

  const handleSendToCustomer = (entry: CustomerHistoryItem) => {
    if (!customer) return;
    setStatusBanner(
      `${entry.reference} sent to ${customer.name} (${customer.email}).`
    );
  };

  const handleConfirmConvertQuote = () => {
    if (!convertConfirmItem || !customer) return;

    const existingOrderCount = customer.history.filter(
      (h) => h.type === "Sales Order"
    ).length;
    const generatedOrderNo = `SO-2026-${String(185 + existingOrderCount).padStart(
      4,
      "0"
    )}`;
    const nowTime = getCurrentFormattedTime();
    const orderEntryId = `so-${Date.now()}`;

    const newSalesOrderEntry: CustomerHistoryItem = {
      id: orderEntryId,
      date: "01 Dec 2026",
      createdTime: nowTime,
      isoDate: "2026-12-01",
      reference: generatedOrderNo,
      fromQuoteNo: convertConfirmItem.reference,
      stockStatus: "Reserved",
      type: "Sales Order",
      timberDetails: convertConfirmItem.timberDetails,
      amountLkr: convertConfirmItem.amountLkr,
      status: "Confirmed",
      notes: `Converted from quotation ${convertConfirmItem.reference} at ${nowTime}.`,
      items: convertConfirmItem.items || DEFAULT_TIMBER_ITEMS,
    };

    setCustomer((prev) => {
      if (!prev) return prev;
      const updatedHistory = prev.history.map((h) =>
        String(h.id) === String(convertConfirmItem.id)
          ? {
              ...h,
              status: "Converted" as const,
              linkedOrderNo: generatedOrderNo,
            }
          : h
      );
      return {
        ...prev,
        history: [newSalesOrderEntry, ...updatedHistory],
      };
    });

    try {
      const raw = window.localStorage.getItem(QUOTATIONS_STORAGE_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const nextList = list.map((q: StoredQuotationEntry) =>
            q.quoteNo === convertConfirmItem.reference
              ? { ...q, status: "Converted" as const }
              : q
          );
          window.localStorage.setItem(
            QUOTATIONS_STORAGE_KEY,
            JSON.stringify(nextList)
          );
        }
      }
    } catch {
      // Ignore storage error
    }

    setStatusBanner(
      `Quotation ${convertConfirmItem.reference} converted to Sales Order ${generatedOrderNo}.`
    );
    setConvertConfirmItem(null);
    setPopup({ kind: "view-history-ref", itemId: orderEntryId });
  };

  const handleConfirmUndoConvertQuote = () => {
    if (!undoConfirmItem || !customer) return;

    setCustomer((prev) => {
      if (!prev) return prev;
      const filtered = prev.history.filter(
        (h) =>
          !(
            h.type === "Sales Order" &&
            h.fromQuoteNo === undoConfirmItem.reference
          )
      );
      const restored = filtered.map((h) =>
        String(h.id) === String(undoConfirmItem.id)
          ? {
              ...h,
              status: "Approved" as const,
              linkedOrderNo: undefined,
            }
          : h
      );
      return {
        ...prev,
        history: restored,
      };
    });

    setStatusBanner(
      `Conversion undone for ${undoConfirmItem.reference}. Status restored to Approved.`
    );
    setUndoConfirmItem(null);
  };

  const handleExportDoc = () => {
    if (!customer) return;
    const rows = [
      [
        "Date",
        "Reference",
        "Type",
        "Timber Details/Items",
        "Amount (LKR)",
        "Status",
      ],
      ...filteredHistory.map((h) => [
        h.date,
        h.reference,
        h.type,
        h.timberDetails,
        h.amountLkr.toFixed(2),
        h.status,
      ]),
    ];

    const csvContent = rows
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${customer.customerCode.toLowerCase()}-history.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <section className="customer-details-page">
        <div className="details-kpi-card">Loading customer details...</div>
      </section>
    );
  }

  if (!customer) {
    return (
      <section className="customer-details-page">
        <div>
          <Link
            href={backHref}
            className={buttonClassName({ variant: "secondary", size: "sm" })}
          >
            <Icon name="arrowLeft" size={14} />
            <span>Back to Customers</span>
          </Link>
        </div>
        <Callout tone="crit" title="Could not load customer">
          {loadError || "Customer record not found."}
        </Callout>
      </section>
    );
  }

  return (
    <section className="customer-details-page">
      <div>
        <Link
          href={backHref}
          className={buttonClassName({ variant: "secondary", size: "sm" })}
        >
          <Icon name="arrowLeft" size={14} />
          <span>Back to Customers</span>
        </Link>
      </div>

      <div className="details-header-row">
        <div className="details-title-group">
          <div className="details-title-line">
            <h1 className="details-title">Customer Details &amp; History</h1>
            <Badge tone={customer.status === "Active" ? "ok" : "crit"}>
              {customer.status}
            </Badge>
          </div>

          <div className="details-meta-line">
            <span className="details-meta-strong">{customer.customerCode}</span>
            <span className="details-meta-strong">{customer.name}</span>
            <span>ID/BR - {customer.idOrBrNumber}</span>
            <span>•</span>
            <span>{customer.type}</span>
          </div>
        </div>

        <div className="details-actions-row">
          <Button type="button" variant="secondary" onClick={handleExportDoc}>
            Export Doc
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setStatusBanner("");
              setPopup({ kind: "edit-customer" });
            }}
          >
            Edit Customer
          </Button>
        </div>
      </div>

      {updateError && (
        <Callout tone="crit" title="Update Error">
          {updateError}
        </Callout>
      )}

      {statusBanner && (
        <Callout tone="ok" title="Updated">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span>{statusBanner}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setStatusBanner("")}
            >
              Dismiss
            </Button>
          </div>
        </Callout>
      )}

      <div className="details-kpi-grid">
        <div className="details-kpi-card">
          <span className="details-kpi-label">Credit Limit</span>
          <span className="details-kpi-value">
            {formatLkr(customer.creditLimit)}
          </span>
          <span className="details-kpi-sub">Approved limit</span>
        </div>

        <div className="details-kpi-card">
          <span className="details-kpi-label">Outstanding Balance</span>
          <span className="details-kpi-value is-warn">
            {formatLkr(customer.outstandingBalance)}
          </span>
          <span className="details-kpi-sub">Unpaid invoices</span>
        </div>

        <div className="details-kpi-card">
          <span className="details-kpi-label">Available Credit</span>
          <span className="details-kpi-value is-success">
            {formatLkr(customer.availableCredit)}
          </span>
          <span className="details-kpi-sub">Remaining credit</span>
        </div>

        <div className="details-kpi-card">
          <span className="details-kpi-label">Credit Status</span>
          <span className="details-kpi-value is-status">
            {customer.creditStatus}
          </span>
          <span className="details-kpi-sub">{customer.paymentTerms}</span>
        </div>
      </div>

      <div className="details-info-strip">
        <div className="details-info-group">
          <span>
            <strong className="details-meta-strong">Phone:</strong>{" "}
            {customer.phone}
          </span>
          <span className="details-divider">|</span>
          <span>
            <strong className="details-meta-strong">Email:</strong>{" "}
            {customer.email}
          </span>
          <span className="details-divider">|</span>
          <span>
            <strong className="details-meta-strong">Address:</strong>{" "}
            {customer.address}
          </span>
        </div>

        <div className="details-info-group">
          <span>
            <strong className="details-meta-strong">TIN/VAT:</strong>{" "}
            {customer.tinOrVatNumber}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatusBanner("");
              setPopup({ kind: "view-tax" });
            }}
          >
            View more Tax Details
          </Button>
        </div>
      </div>

      <div className="details-history-card">
        <div className="details-history-topbar">
          <div>
            <h2 className="details-history-title">History</h2>
            <p className="details-history-subtitle">
              Latest quotations, sales orders, invoices, and payments (Most
              recent first)
            </p>
          </div>

          <div className="details-filter-controls">
            <input
              type="text"
              placeholder="Search by Reference number..."
              value={searchRef}
              onChange={(e) => setSearchRef(e.target.value)}
              className="details-search-input"
            />

            <Button
              type="button"
              variant="secondary"
              size="sm"
              iconOnly
              aria-label="Search history"
              onClick={() => void loadCustomer()}
            >
              <Icon name="search" size={14} />
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              iconOnly
              aria-label="Reset history filters"
              onClick={handleResetFilters}
            >
              <Icon name="refresh" size={14} />
            </Button>

            <input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="details-date-input"
            />

            <input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="details-date-input"
            />
          </div>
        </div>

        <DataTable
          caption="Transaction history"
          minWidth={820}
          empty={<EmptyState icon="inbox" title="No transactions found for the selected filter." />}
        >
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Reference</th>
              <th scope="col">Type</th>
              <th scope="col">Timber Details/Items</th>
              <th scope="col" className={tableStyles.num}>Amount (LKR)</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredHistory.map((item) => (
              <tr key={item.id}>
                <td>{item.date}</td>
                <td>
                  <button
                    type="button"
                    className={tableStyles.ref}
                    onClick={() => setPopup({ kind: "view-history-ref", itemId: item.id })}
                    title={`View ${item.type} ${item.reference}`}
                  >
                    {item.reference}
                  </button>
                </td>
                <td>{item.type}</td>
                <td className={tableStyles.full}>{item.timberDetails}</td>
                <td className={tableStyles.num}>{formatLkr(item.amountLkr)}</td>
                <td>
                  <Badge tone={getHistoryBadgeTone(item.status)}>{item.status}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </div>

      {/* Full Linked Quotation / Sales Order View Pop-up */}
      <LinkedQuoteOrderDetailsModal
        item={activeHistoryItem}
        customer={customer}
        onClose={() => setPopup(null)}
        onDownload={handleDownloadHistoryDocument}
        onSendToCustomer={handleSendToCustomer}
        onRequestConvert={(entry) => setConvertConfirmItem(entry)}
        onRequestUndoConvert={(entry) => setUndoConfirmItem(entry)}
      />

      <ConfirmDialog
        open={Boolean(convertConfirmItem)}
        onClose={() => setConvertConfirmItem(null)}
        title="Convert Quotation to Sales Order"
        description={
          convertConfirmItem
            ? `Are you sure you want to convert quotation ${convertConfirmItem.reference} for ${customer.name} (${formatAmountOnly(convertConfirmItem.amountLkr)} LKR) into a Sales Order?`
            : ""
        }
        confirmLabel="Yes, Convert to Order"
        tone="primary"
        onConfirm={handleConfirmConvertQuote}
      />

      <ConfirmDialog
        open={Boolean(undoConfirmItem)}
        onClose={() => setUndoConfirmItem(null)}
        title="Undo Quotation Conversion"
        description={
          undoConfirmItem
            ? `Are you sure you want to undo the conversion for ${undoConfirmItem.reference}? The linked Sales Order will be removed and status restored.`
            : ""
        }
        confirmLabel="Yes, Undo Conversion"
        tone="danger"
        onConfirm={handleConfirmUndoConvertQuote}
      />

      {/* 1. View Tax Details Pop-up */}
      <TaxDetailsModal
        open={popup?.kind === "view-tax"}
        taxProfile={resolvedTaxProfile}
        onClose={() => setPopup(null)}
        onEditTax={() => setPopup({ kind: "edit-tax" })}
      />

      {/* 2. Edit Tax Details Pop-up */}
      <EditTaxPopup
        open={popup?.kind === "edit-tax"}
        taxProfile={resolvedTaxProfile}
        saving={updating}
        onClose={() => setPopup({ kind: "view-tax" })}
        onUploadDoc={async (file) => {
          await customerDocumentsApi.uploadDocument(customer.id, file);
          await loadDocuments();
          const todayLabel = new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
          setAuditLog((prev) => [
            {
              id: `aud-${Date.now()}`,
              date: todayLabel,
              updatedBy: "Current User",
              changeDescription: `Uploaded tax document: ${file.name}`,
              previousValue: "-",
              newValue: file.name,
            },
            ...prev,
          ]);
        }}
        onDeleteDoc={async (docId) => {
          const target = dbDocuments.find((d) => d.id === docId);
          await customerDocumentsApi.deleteDocument(customer.id, docId);
          await loadDocuments();
          const todayLabel = new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
          setAuditLog((prev) => [
            {
              id: `aud-${Date.now()}`,
              date: todayLabel,
              updatedBy: "Current User",
              changeDescription: `Deleted tax document: ${target?.fileName || docId}`,
              previousValue: target?.fileName || docId,
              newValue: "Removed",
            },
            ...prev,
          ]);
        }}
        onSave={async (updated) => {
          const prevRateLabel = `${Number(customer.taxRate).toFixed(2)} %`;
          const nextRateLabel = `${Number(updated.applicableTaxRate).toFixed(2)} %`;
          const todayLabel = new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });

          const saved = await updateCustomer(customer.id, {
            name: customer.name,
            idOrBrNumber: customer.idOrBrNumber,
            type: customer.type,
            status: customer.status,
            phone: customer.phone,
            email: customer.email,
            address: customer.address,
            taxType: updated.taxType,
            tinOrVatNumber: updated.tinOrVatNumber,
            taxRate: updated.applicableTaxRate,
            creditLimit: customer.creditLimit,
            paymentTerms: customer.paymentTerms,
            notes: customer.notes || "",
            version: customer.version,
          });

          if (!saved) {
            return;
          }

          setTaxMetaOverrides({
            registeredLegalEntityName: updated.registeredLegalEntityName,
            svatRegistrationNo: updated.svatRegistrationNo,
            effectiveRegistrationDate: updated.effectiveRegistrationDate,
            verificationStatus: updated.verificationStatus,
            lastChecked: todayLabel,
          });

          setAuditLog((prev) => [
            {
              id: `aud-${Date.now()}`,
              date: todayLabel,
              updatedBy: "Current User",
              changeDescription: `Updated ${updated.taxType} details & tax rate`,
              previousValue: prevRateLabel,
              newValue: nextRateLabel,
            },
            ...prev,
          ]);

          await loadCustomer();
          setStatusBanner("Tax details updated successfully.");
          setPopup({ kind: "view-tax" });
        }}
      />

      {/* 3. Edit Customer Pop-up */}
      <EditCustomerPopup
        open={popup?.kind === "edit-customer"}
        customer={customer}
        latestDocName={dbDocuments[0]?.fileName}
        saving={updating}
        onClose={() => setPopup(null)}
        onSave={async (updated) => {
          const saved = await updateCustomer(customer.id, {
            ...updated,
            version: customer.version,
          });
          if (!saved) {
            return;
          }

          if (updated.pendingFile) {
            await customerDocumentsApi.uploadDocument(
              customer.id,
              updated.pendingFile
            );
          }

          await loadCustomer();
          setStatusBanner("Customer details updated successfully.");
          setPopup(null);
        }}
      />
    </section>
  );
}
