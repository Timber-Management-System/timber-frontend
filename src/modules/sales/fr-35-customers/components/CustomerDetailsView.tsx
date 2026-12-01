"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button, buttonClassName } from "@/shared/components/ui/Button";
import { Callout } from "@/shared/components/ui/Callout";
import { Dialog } from "@/shared/components/ui/Dialog";
import { Icon } from "@/shared/components/ui/Icon";
import { SelectField, type SelectOption } from "@/shared/components/ui/SelectField";
import { TextField } from "@/shared/components/ui/TextField";

import "./CustomerListView.css";
import {
  TaxDetailsModal,
  type CustomerTaxProfile,
  type TaxDocumentItem,
} from "./TaxDetailsModal";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const CUSTOMERS_API = `${API_BASE}/api/customers`;

export interface CustomerHistoryItem {
  id: string | number;
  date: string;
  isoDate: string;
  reference: string;
  type: "Quotation" | "Sales Order" | "Invoice" | "Payment";
  timberDetails: string;
  amountLkr: number;
  status: "Draft" | "Confirmed" | "Unpaid" | "Invoiced" | "Received" | "Paid";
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
  history: CustomerHistoryItem[];
}

type ActivePopup =
  | { kind: "view-tax" }
  | { kind: "edit-tax" }
  | { kind: "edit-customer" }
  | null;

const EDIT_TAX_TYPE_OPTIONS: SelectOption[] = [
  { value: "Standard VAT", label: "Standard VAT" },
  { value: "VAT Registered", label: "VAT Registered" },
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

const MOCK_CUSTOMER_DETAILS: Record<string, CustomerDetailsRecord> = {
  "1": {
    id: 1,
    customerCode: "CUS-001",
    name: "Green Wood Traders",
    idOrBrNumber: "1234567890",
    type: "Wholesaler",
    status: "Active",
    creditLimit: 500000,
    outstandingBalance: 125000,
    availableCredit: 375000,
    creditStatus: "Within credit limit",
    paymentTerms: "Payment terms: 30 days",
    phone: "+94 77 123 4567",
    email: "accounts@greenwood.lk",
    address: "42 Timber Lane, Moratuwa, Sri Lanka",
    tinOrVatNumber: "1234567890",
    taxType: "VAT Registered",
    taxRate: 18,
    notes: "Priority wholesale buyer for seasoned Teak and Mahogany planks.",
    history: [
      {
        id: "h-1",
        date: "Nov 2026",
        isoDate: "2026-11-22",
        reference: "QUO-2026-0216",
        type: "Quotation",
        timberDetails: "Teak Plank-2.5m³",
        amountLkr: 60000,
        status: "Draft",
      },
      {
        id: "h-2",
        date: "Nov 2026",
        isoDate: "2026-11-18",
        reference: "SO-2026-0184",
        type: "Sales Order",
        timberDetails: "-",
        amountLkr: 95000,
        status: "Confirmed",
      },
      {
        id: "h-3",
        date: "Nov 2026",
        isoDate: "2026-11-14",
        reference: "INV-2026-0312",
        type: "Invoice",
        timberDetails: "-",
        amountLkr: 125000,
        status: "Unpaid",
      },
      {
        id: "h-4",
        date: "Nov 2026",
        isoDate: "2026-11-09",
        reference: "SO-2026-0179",
        type: "Sales Order",
        timberDetails: "-",
        amountLkr: 125000,
        status: "Invoiced",
      },
      {
        id: "h-5",
        date: "Nov 2026",
        isoDate: "2026-11-03",
        reference: "PAY-2026-0128",
        type: "Payment",
        timberDetails: "-",
        amountLkr: 80000,
        status: "Received",
      },
      {
        id: "h-6",
        date: "Oct 2026",
        isoDate: "2026-10-25",
        reference: "INV-2026-0296",
        type: "Invoice",
        timberDetails: "-",
        amountLkr: 80000,
        status: "Paid",
      },
    ],
  },
};

function formatLkr(amount: number): string {
  return `${Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} LKR`;
}

function getHistoryBadgeTone(
  status: CustomerHistoryItem["status"]
): "ok" | "warn" | "crit" | "neutral" {
  switch (status) {
    case "Confirmed":
    case "Received":
    case "Paid":
      return "ok";
    case "Unpaid":
      return "crit";
    case "Invoiced":
      return "warn";
    case "Draft":
    default:
      return "neutral";
  }
}

function EditTaxPopup({
  open,
  taxProfile,
  onClose,
  onSave,
}: {
  open: boolean;
  taxProfile: CustomerTaxProfile;
  onClose: () => void;
  onSave: (updated: {
    taxType: string;
    tinOrVatNumber: string;
    applicableTaxRate: number;
    registeredLegalEntityName: string;
    svatRegistrationNo: string;
    effectiveRegistrationDate: string;
    verificationStatus: string;
    documents: TaxDocumentItem[];
  }) => void;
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
  const [draftDocuments, setDraftDocuments] = useState<TaxDocumentItem[]>(
    taxProfile.documents
  );

  // Start from the saved values every time the popup opens (set during render, not in an effect).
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
      setDraftDocuments(taxProfile.documents);
    }
  }

  const handleUploadDocument = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const kb = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel =
      kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;

    const uploadedDoc: TaxDocumentItem = {
      id: `doc-${Date.now()}`,
      fileName: file.name,
      uploadedDate: "28 Nov 2026",
      sizeLabel,
    };

    setDraftDocuments((prev) => [uploadedDoc, ...prev]);
    e.target.value = "";
  };

  const handleRemoveDocument = (docId: string) => {
    setDraftDocuments((prev) => prev.filter((doc) => doc.id !== docId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      taxType: taxType.trim() || "Standard VAT",
      tinOrVatNumber: tinOrVatNumber.trim() || "-",
      applicableTaxRate: Math.max(0, Number(applicableTaxRate) || 0),
      registeredLegalEntityName:
        registeredLegalEntityName.trim() || taxProfile.customerName,
      svatRegistrationNo: svatRegistrationNo.trim() || "Not Applicable",
      effectiveRegistrationDate:
        effectiveRegistrationDate.trim() || "01 Jan 2024",
      verificationStatus,
      documents: draftDocuments,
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
          {draftDocuments.length} document(s) attached • Updates sync with
          Customer Tax Details
        </span>
      }
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="edit-tax-form" variant="primary">
            Save Tax Details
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
                + Upload Document
              </span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleUploadDocument}
                style={{ display: "none" }}
              />
            </label>
          </div>

          <div className="edit-tax-doc-scroll">
            {draftDocuments.length === 0 ? (
              <div className="tax-doc-meta">
                No tax documents attached for this customer.
              </div>
            ) : (
              draftDocuments.map((doc) => (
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
                    onClick={() => handleRemoveDocument(doc.id)}
                  >
                    Delete
                  </Button>
                </div>
              ))
            )}
          </div>

          <Callout tone="info">
            Changes to tax rate, TIN/VAT number, or certificates will be
            recorded in the Tax Modification Audit Log upon saving.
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
  onClose,
  onSave,
}: {
  open: boolean;
  customer: CustomerDetailsRecord;
  latestDocName?: string;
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
    uploadedDoc?: TaxDocumentItem;
    creditLimit: number;
    paymentTerms: string;
    notes: string;
  }) => void;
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
  const [uploadedDoc, setUploadedDoc] = useState<TaxDocumentItem | undefined>(
    undefined
  );
  const [creditLimit, setCreditLimit] = useState(String(customer.creditLimit));
  const [paymentTerms, setPaymentTerms] = useState(customer.paymentTerms);
  const [notes, setNotes] = useState(customer.notes || "");

  // Start from the saved customer every time the popup opens (set during render, not in an effect).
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
      setUploadedDoc(undefined);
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
    if (!file) return;
    const kb = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel =
      kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;

    setUploadedDoc({
      id: `doc-${Date.now()}`,
      fileName: file.name,
      uploadedDate: "28 Nov 2026",
      sizeLabel,
    });
    e.target.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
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
      uploadedDoc,
      creditLimit: parsedCreditLimit,
      paymentTerms: paymentTerms.trim() || "Payment terms: 30 days",
      notes: notes.trim(),
    });
  };

  const activeDocName = uploadedDoc?.fileName || latestDocName;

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
          Last updated on 10 Nov 2026 by Alex Morgan.
        </span>
      }
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="edit-customer-form" variant="primary">
            Save Changes
          </Button>
        </>
      }
    >
      <form
        id="edit-customer-form"
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "14px" }}
      >
        {/* 1 Customer Information */}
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

        {/* 2 Contact Details & 3 Business & Tax Details */}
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
                      {activeDocName ? "Replace Document" : "Upload Document"}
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
                    <Badge tone={uploadedDoc ? "ok" : "neutral"}>
                      {uploadedDoc ? "New" : "Attached"}
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 4 Credit Settings & 5 Notes */}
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

export function CustomerDetailsView({
  customerId,
  basePath = "/customers",
}: {
  customerId: string;
  basePath?: string;
}) {
  const [customer, setCustomer] = useState<CustomerDetailsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchRef, setSearchRef] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [popup, setPopup] = useState<ActivePopup>(null);
  const [statusBanner, setStatusBanner] = useState("");

  const [taxProfile, setTaxProfile] = useState<CustomerTaxProfile>({
    customerCode: "CUS-001",
    customerName: "Green Wood Traders",
    idOrBrNumber: "1234567890",
    customerType: "Wholesaler",
    registrationBadge: "VAT Registered",
    taxType: "Standard VAT",
    tinOrVatNumber: "1234567890-7000",
    applicableTaxRate: 18,
    verificationStatus: "Verified",
    lastChecked: "10 Nov 2026",
    registeredLegalEntityName: "Green Wood Traders (Pvt) Ltd",
    svatRegistrationNo: "Not Applicable",
    effectiveRegistrationDate: "01 Jan 2024",
    documents: [
      {
        id: "doc-1",
        fileName: "VAT_Registration_Certificate_2026.pdf",
        uploadedDate: "12 Jan 2026",
        sizeLabel: "1.4 MB",
      },
      {
        id: "doc-2",
        fileName: "TIN_Certificate_GreenWood.pdf",
        uploadedDate: "12 Jan 2026",
        sizeLabel: "890 KB",
      },
    ],
    auditLog: [
      {
        id: "aud-1",
        date: "10 Nov 2026",
        updatedBy: "Alex Morgan",
        changeDescription: "Updated Standard VAT Rate",
        previousValue: "15.00%",
        newValue: "18.00%",
      },
      {
        id: "aud-2",
        date: "12 Jan 2026",
        updatedBy: "Alex Morgan",
        changeDescription: "Verified VAT Certificate & TIN Number",
        previousValue: "Pending",
        newValue: "1234567890-7000",
      },
    ],
  });

  const backHref = basePath.endsWith("/") ? basePath.slice(0, -1) : basePath;

  const fetchCustomer = useCallback(async (): Promise<CustomerDetailsRecord> => {
    try {
      const res = await fetch(
        `${CUSTOMERS_API}/${encodeURIComponent(customerId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as CustomerDetailsRecord;
    } catch {
      const fallback =
        MOCK_CUSTOMER_DETAILS[customerId] ??
        Object.values(MOCK_CUSTOMER_DETAILS)[0];
      return { ...fallback, id: customerId };
    }
  }, [customerId]);

  // "Try again" button: show the spinner, then load.
  const loadCustomer = useCallback(async () => {
    setLoading(true);
    setCustomer(await fetchCustomer());
    setLoading(false);
  }, [fetchCustomer]);

  useEffect(() => {
    let active = true;
    void fetchCustomer().then((data) => {
      if (!active) return;
      setCustomer(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchCustomer]);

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

  if (loading || !customer) {
    return (
      <section className="customer-details-page">
        <div className="details-kpi-card">Loading customer details...</div>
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

        <div className="details-table-scroll">
          <table className="details-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Reference</th>
                <th>Type</th>
                <th>Timber Details/Items</th>
                <th>Amount (LKR)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="details-empty-cell">
                    No transactions found for the selected filter.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => (
                  <tr key={item.id}>
                    <td>{item.date}</td>
                    <td className="details-ref-cell">{item.reference}</td>
                    <td>{item.type}</td>
                    <td>{item.timberDetails}</td>
                    <td>{formatLkr(item.amountLkr)}</td>
                    <td>
                      <Badge tone={getHistoryBadgeTone(item.status)}>
                        {item.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="details-table-footer">
          Showing {filteredHistory.length} recent transactions (Amounts shown in
          LKR)
        </div>
      </div>

      {/* 1. View Tax Details Pop-up */}
      <TaxDetailsModal
        open={popup?.kind === "view-tax"}
        taxProfile={{
          ...taxProfile,
          customerCode: customer.customerCode,
          customerName: customer.name,
          idOrBrNumber: customer.idOrBrNumber,
          customerType: customer.type,
          taxType: customer.taxType || taxProfile.taxType,
          tinOrVatNumber: customer.tinOrVatNumber || taxProfile.tinOrVatNumber,
          applicableTaxRate: customer.taxRate ?? taxProfile.applicableTaxRate,
        }}
        onClose={() => setPopup(null)}
        onEditTax={() => setPopup({ kind: "edit-tax" })}
      />

      {/* 2. Edit Tax Details Pop-up */}
      <EditTaxPopup
        open={popup?.kind === "edit-tax"}
        taxProfile={{
          ...taxProfile,
          customerCode: customer.customerCode,
          customerName: customer.name,
          idOrBrNumber: customer.idOrBrNumber,
          customerType: customer.type,
          taxType: customer.taxType || taxProfile.taxType,
          tinOrVatNumber: customer.tinOrVatNumber || taxProfile.tinOrVatNumber,
          applicableTaxRate: customer.taxRate ?? taxProfile.applicableTaxRate,
        }}
        onClose={() => setPopup({ kind: "view-tax" })}
        onSave={(updated) => {
          const prevRateLabel = `${Number(
            customer.taxRate ?? taxProfile.applicableTaxRate
          ).toFixed(2)} %`;
          const nextRateLabel = `${Number(updated.applicableTaxRate).toFixed(
            2
          )} %`;

          setCustomer((prev) =>
            prev
              ? {
                  ...prev,
                  taxType: updated.taxType,
                  tinOrVatNumber: updated.tinOrVatNumber,
                  taxRate: updated.applicableTaxRate,
                }
              : prev
          );

          setTaxProfile((prev) => ({
            ...prev,
            taxType: updated.taxType,
            tinOrVatNumber: updated.tinOrVatNumber,
            applicableTaxRate: updated.applicableTaxRate,
            registeredLegalEntityName: updated.registeredLegalEntityName,
            svatRegistrationNo: updated.svatRegistrationNo,
            effectiveRegistrationDate: updated.effectiveRegistrationDate,
            verificationStatus: updated.verificationStatus,
            documents: updated.documents,
            lastChecked: "28 Nov 2026",
            auditLog: [
              {
                id: `aud-${Date.now()}`,
                date: "28 Nov 2026",
                updatedBy: "Amali Jayasinghe",
                changeDescription: `Updated ${updated.taxType} details & tax rate`,
                previousValue: prevRateLabel,
                newValue: nextRateLabel,
              },
              ...prev.auditLog,
            ],
          }));

          setStatusBanner("Tax details updated successfully.");
          setPopup({ kind: "view-tax" });
        }}
      />

      {/* 3. Edit Customer Pop-up */}
      <EditCustomerPopup
        open={popup?.kind === "edit-customer"}
        customer={customer}
        latestDocName={taxProfile.documents[0]?.fileName}
        onClose={() => setPopup(null)}
        onSave={(updated) => {
          setCustomer((prev) => {
            if (!prev) return prev;
            const nextAvailableCredit = Math.max(
              0,
              updated.creditLimit - prev.outstandingBalance
            );
            const nextCreditStatus =
              updated.creditLimit <= 0
                ? "Cash / No credit limit"
                : prev.outstandingBalance <= updated.creditLimit
                ? "Within credit limit"
                : "Exceeded credit limit";

            return {
              ...prev,
              name: updated.name,
              idOrBrNumber: updated.idOrBrNumber,
              type: updated.type,
              status: updated.status,
              phone: updated.phone,
              email: updated.email,
              address: updated.address,
              taxType: updated.taxType,
              tinOrVatNumber: updated.tinOrVatNumber,
              taxRate: updated.taxRate,
              creditLimit: updated.creditLimit,
              availableCredit: nextAvailableCredit,
              creditStatus: nextCreditStatus,
              paymentTerms: updated.paymentTerms,
              notes: updated.notes,
            };
          });

          setTaxProfile((prev) => ({
            ...prev,
            customerName: updated.name,
            idOrBrNumber: updated.idOrBrNumber,
            customerType: updated.type,
            taxType: updated.taxType,
            tinOrVatNumber: updated.tinOrVatNumber,
            applicableTaxRate: updated.taxRate,
            documents: updated.uploadedDoc
              ? [updated.uploadedDoc, ...prev.documents]
              : prev.documents,
          }));

          setStatusBanner("Customer details updated successfully.");
          setPopup(null);
        }}
      />
    </section>
  );
}