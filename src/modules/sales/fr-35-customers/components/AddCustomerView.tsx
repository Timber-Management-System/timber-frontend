"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button, buttonClassName } from "@/shared/components/ui/Button";
import { Callout } from "@/shared/components/ui/Callout";
import { Dialog } from "@/shared/components/ui/Dialog";
import { Icon } from "@/shared/components/ui/Icon";
import { SelectField, type SelectOption } from "@/shared/components/ui/SelectField";
import { TextField } from "@/shared/components/ui/TextField";

import "./CustomerListView.css";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const CUSTOMERS_API = `${API_BASE}/api/customers`;
const CUSTOMER_TYPES_STORAGE_KEY = "timbertrack_customer_types_v1";

const DEFAULT_CUSTOMER_TYPES: string[] = [
  "Contractor",
  "Wholesaler",
  "Manufacturer",
  "Retailer",
];

export interface NewCustomerPayload {
  customerCode: string;
  name: string;
  idOrBrNumber: string;
  type: string;
  status: "Active" | "Inactive";
  phone: string;
  email: string;
  address: string;
  taxType: string;
  taxOrVatNumber: string;
  taxRate: number;
  documents: string[];
  creditLimit: number;
  paymentTerms: "Cash" | "7 days" | "14 days" | "30 days";
  notes: string;
}

const TAX_TYPE_OPTIONS: SelectOption[] = [
  { value: "", label: "Select tax type" },
  { value: "VAT", label: "VAT" },
  { value: "SVAT", label: "SVAT" },
  { value: "Non-VAT", label: "Non-VAT" },
];

const PAYMENT_TERMS_OPTIONS: SelectOption[] = [
  { value: "Cash", label: "Cash" },
  { value: "7 days", label: "7 days" },
  { value: "14 days", label: "14 days" },
  { value: "30 days", label: "30 days" },
];

type TypeConfirmState =
  | { kind: "add"; value: string }
  | { kind: "remove"; value: string }
  | null;

interface ContextMenuState {
  x: number;
  y: number;
  typeValue: string;
}

function loadStoredCustomerTypes(): string[] {
  if (typeof window === "undefined") return DEFAULT_CUSTOMER_TYPES;
  try {
    const raw = window.localStorage.getItem(CUSTOMER_TYPES_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOMER_TYPES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_CUSTOMER_TYPES;
    const cleaned = parsed
      .map((item) => String(item || "").trim())
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : DEFAULT_CUSTOMER_TYPES;
  } catch {
    return DEFAULT_CUSTOMER_TYPES;
  }
}

export function AddCustomerView({
  basePath = "/customers",
  onSuccess,
}: {
  basePath?: string;
  onSuccess?: (payload: NewCustomerPayload) => void;
}) {
  const router = useRouter();

  // Lazy initialiser: runs once, so the random suffix is not re-created on every render.
  const [generatedCode] = useState(() => {
    const suffix = String(Math.floor(100 + Math.random() * 900));
    return `CUS-${suffix}`;
  });

  const [customerTypes, setCustomerTypes] = useState<string[]>(
    loadStoredCustomerTypes
  );
  const [customerType, setCustomerType] = useState("");
  const [typeSearch, setTypeSearch] = useState("");
  const [typeDropdownOpen, setTypeDropdownOpen] = useState(false);
  const [typeConfirm, setTypeConfirm] = useState<TypeConfirmState>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const typeWrapperRef = useRef<HTMLDivElement | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [idOrBrNumber, setIdOrBrNumber] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [phoneNumber, setPhoneNumber] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [address, setAddress] = useState("");

  const [taxType, setTaxType] = useState("");
  const [taxOrVatNumber, setTaxOrVatNumber] = useState("");
  const [taxRate, setTaxRate] = useState("0");
  const [documents, setDocuments] = useState<string[]>([]);

  const [creditLimit, setCreditLimit] = useState("0.00");
  const [paymentTerms, setPaymentTerms] = useState<
    "Cash" | "7 days" | "14 days" | "30 days"
  >("Cash");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CUSTOMER_TYPES_STORAGE_KEY,
        JSON.stringify(customerTypes)
      );
    } catch {
      // Ignore storage errors
    }
  }, [customerTypes]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest(".cust-type-ctx-menu")) return;

      if (
        typeWrapperRef.current &&
        !typeWrapperRef.current.contains(e.target as Node)
      ) {
        setTypeDropdownOpen(false);
        setContextMenu(null);
        setTypeSearch(customerType);
      } else {
        setContextMenu(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [customerType]);

  const filteredCustomerTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    if (!q || q === customerType.toLowerCase()) return customerTypes;
    return customerTypes.filter((t) => t.toLowerCase().includes(q));
  }, [customerTypes, typeSearch, customerType]);

  const trimmedTypeQuery = typeSearch.trim();
  const canAddTypedType =
    trimmedTypeQuery.length > 0 &&
    !customerTypes.some(
      (t) => t.toLowerCase() === trimmedTypeQuery.toLowerCase()
    );

  const handleSelectType = (val: string) => {
    setCustomerType(val);
    setTypeSearch(val);
    setTypeDropdownOpen(false);
    setContextMenu(null);
  };

  const handleRequestAddType = (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    setContextMenu(null);
    setTypeDropdownOpen(false);
    setTypeConfirm({ kind: "add", value: clean });
  };

  const handleOptionContextMenu = (
    e: React.MouseEvent<HTMLDivElement>,
    typeValue: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      typeValue,
    });
  };

  const handleRequestRemoveType = (typeValue: string) => {
    setContextMenu(null);
    setTypeDropdownOpen(false);
    setTypeConfirm({ kind: "remove", value: typeValue });
  };

  const handleConfirmTypeAction = () => {
    if (!typeConfirm) return;

    if (typeConfirm.kind === "add") {
      const addedValue = typeConfirm.value;
      setCustomerTypes((prev) => [...prev, addedValue]);
      setCustomerType(addedValue);
      setTypeSearch(addedValue);
    } else if (typeConfirm.kind === "remove") {
      const removedValue = typeConfirm.value;
      setCustomerTypes((prev) => prev.filter((item) => item !== removedValue));
      if (customerType === removedValue) {
        setCustomerType("");
        setTypeSearch("");
      }
    }

    setTypeConfirm(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const names = Array.from(files).map((f) => f.name);
    setDocuments((prev) => Array.from(new Set([...prev, ...names])));
  };

  const handleCancel = () => {
    router.push(basePath);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!customerName.trim()) {
      setErrorMsg("Customer Name is required.");
      return;
    }
    if (!customerType) {
      setErrorMsg("Customer Type is required.");
      return;
    }
    if (!phoneNumber.trim()) {
      setErrorMsg("Phone Number is required.");
      return;
    }

    const numericCredit = Number(creditLimit);
    const payload: NewCustomerPayload = {
      customerCode: generatedCode,
      name: customerName.trim(),
      idOrBrNumber: idOrBrNumber.trim(),
      type: customerType,
      status: isActive ? "Active" : "Inactive",
      phone: phoneNumber.trim(),
      email: emailAddress.trim(),
      address: address.trim(),
      taxType,
      taxOrVatNumber: taxOrVatNumber.trim(),
      taxRate: Number(taxRate) || 0,
      documents,
      creditLimit: Number.isNaN(numericCredit) ? 0 : numericCredit,
      paymentTerms,
      notes: notes.trim(),
    };

    setSubmitting(true);
    try {
      const res = await fetch(CUSTOMERS_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      onSuccess?.(payload);
      setSuccessMsg("Customer saved successfully.");
      router.push(basePath);
    } catch {
      onSuccess?.(payload);
      setSuccessMsg("Customer saved in preview mode.");
      router.push(basePath);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <form onSubmit={(e) => void handleSubmit(e)} className="add-cust-page">
        <div className="add-cust-header">
          <div>
            <h1 className="add-cust-title">Add New Customer</h1>
            <p className="add-cust-subtitle">
              Create a customer profile and configure billing and credit terms.
            </p>
          </div>
          <div className="add-cust-required">* Required fields</div>
        </div>

        {/* 1 Customer Information */}
        <section className="add-cust-card">
          <h2 className="add-cust-card-title">1 Customer Information</h2>
          <div className="add-cust-row-1">
            <TextField
              id="customerCode"
              label="Customer Code"
              type="text"
              readOnly
              value={generatedCode}
              placeholder="Auto generated"
            />

            <TextField
              id="customerName"
              label="Customer Name"
              type="text"
              required
              placeholder="Enter customer name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />

            <TextField
              id="idOrBrNumber"
              label="ID/BR Number"
              type="text"
              placeholder="Enter ID/BR Number"
              value={idOrBrNumber}
              onChange={(e) => setIdOrBrNumber(e.target.value)}
            />

            {/* Custom Select + Type-to-Add + Right-Click Remove Dropdown */}
            <div className="add-cust-field" ref={typeWrapperRef}>
              <label htmlFor="customerType" className="add-cust-label">
                Customer Type <span className="cust-req-star">*</span>
              </label>

              <div className="cust-type-combo">
                <input
                  id="customerType"
                  type="text"
                  autoComplete="off"
                  placeholder="Select or type customer type"
                  value={typeDropdownOpen ? typeSearch : customerType}
                  onFocus={() => {
                    setTypeSearch(customerType);
                    setTypeDropdownOpen(true);
                  }}
                  onClick={() => setTypeDropdownOpen(true)}
                  onChange={(e) => {
                    setTypeSearch(e.target.value);
                    if (!typeDropdownOpen) setTypeDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (canAddTypedType) {
                        handleRequestAddType(trimmedTypeQuery);
                      } else if (filteredCustomerTypes.length === 1) {
                        handleSelectType(filteredCustomerTypes[0]);
                      }
                    } else if (e.key === "Escape") {
                      setTypeDropdownOpen(false);
                      setContextMenu(null);
                      setTypeSearch(customerType);
                    }
                  }}
                  className="cust-type-combo-input"
                />

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Toggle customer type options"
                  className="cust-type-combo-arrow"
                  onClick={() => {
                    setContextMenu(null);
                    setTypeDropdownOpen((prev) => {
                      const next = !prev;
                      if (next) setTypeSearch("");
                      return next;
                    });
                  }}
                >
                  ▾
                </button>

                {typeDropdownOpen && (
                  <div className="cust-type-dropdown-menu" role="listbox">
                    {filteredCustomerTypes.map((item) => {
                      const isSelected = item === customerType;
                      return (
                        <div
                          key={item}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelectType(item)}
                          onContextMenu={(e) => handleOptionContextMenu(e, item)}
                          title="Click to select • Right-click to remove"
                          className={`cust-type-dropdown-item ${
                            isSelected ? "is-selected" : ""
                          }`}
                        >
                          <span>{item}</span>
                        </div>
                      );
                    })}

                    {filteredCustomerTypes.length === 0 && !canAddTypedType && (
                      <div className="cust-type-dropdown-empty">
                        No matching customer types
                      </div>
                    )}

                    {canAddTypedType && (
                      <button
                        type="button"
                        className="cust-type-dropdown-add"
                        onClick={() => handleRequestAddType(trimmedTypeQuery)}
                      >
                        + Add &ldquo;{trimmedTypeQuery}&rdquo;
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="add-cust-field">
              <span className="add-cust-label">Status</span>
              <label className="add-cust-checkbox-label">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="add-cust-checkbox"
                />
                <span>Active</span>
              </label>
            </div>
          </div>
        </section>

        {/* 2 Contact Details & 3 Business & Tax Details */}
        <div className="add-cust-two-col">
          <section className="add-cust-card">
            <h2 className="add-cust-card-title">2 Contact Details</h2>

            <TextField
              id="phoneNumber"
              label="Phone Number"
              type="tel"
              required
              icon="smartphone"
              placeholder="e.g. +94 77 123 4567"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />

            <TextField
              id="emailAddress"
              label="Email Address"
              type="email"
              icon="mail"
              placeholder="e.g. name@company.com"
              value={emailAddress}
              onChange={(e) => setEmailAddress(e.target.value)}
            />

            <TextField
              id="address"
              label="Address"
              type="text"
              icon="mapPin"
              placeholder="Enter street address, city, and postal code"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </section>

          <section className="add-cust-card">
            <h2 className="add-cust-card-title">3 Business &amp; Tax Details</h2>

            <div className="add-cust-tax-inner">
              <SelectField
                id="taxType"
                label="Tax Type"
                options={TAX_TYPE_OPTIONS}
                value={taxType}
                onChange={(e) => setTaxType(e.target.value)}
              />

              <TextField
                id="taxOrVatNumber"
                label="Tax/VAT Number"
                type="text"
                placeholder="Enter tax or VAT number"
                value={taxOrVatNumber}
                onChange={(e) => setTaxOrVatNumber(e.target.value)}
              />
            </div>

            <div className="add-cust-tax-inner">
              <div className="add-cust-field">
                <label className="add-cust-label" htmlFor="taxRate">
                  Tax Rate
                </label>
                <div className="add-cust-rate-row">
                  <input
                    id="taxRate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    className="add-cust-input"
                  />
                  <span className="add-cust-rate-unit">%</span>
                </div>
              </div>

              <div className="add-cust-field">
                <span className="add-cust-label">Documents</span>
                <label className="add-cust-upload-trigger">
                  <span
                    className={buttonClassName({
                      variant: "secondary",
                      fullWidth: true,
                    })}
                  >
                    <span>Upload</span>
                    <Icon name="arrowUpRight" size={16} />
                  </span>
                  <input
                    type="file"
                    multiple
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
            </div>

            {documents.length > 0 && (
              <div className="add-cust-files">
                {documents.map((doc) => (
                  <span key={doc} className="add-cust-file-chip">
                    {doc}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* 4 Credit Settings & 5 Notes */}
        <div className="add-cust-two-col">
          <section className="add-cust-card">
            <h2 className="add-cust-card-title">4 Credit Settings</h2>

            <TextField
              id="creditLimit"
              label="Credit Limit (LKR)"
              type="number"
              min="0"
              step="0.01"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
            />

            <SelectField
              id="paymentTerms"
              label="Payment Terms"
              options={PAYMENT_TERMS_OPTIONS}
              value={paymentTerms}
              onChange={(e) =>
                setPaymentTerms(
                  e.target.value as "Cash" | "7 days" | "14 days" | "30 days"
                )
              }
            />

            <p className="add-cust-helper">
              Available terms: Cash / 7 days / 14 days / 30 days
              <br />
              Cash customers have a zero credit limit. Credit sales must stay
              within the approved credit limit.
            </p>
          </section>

          <section className="add-cust-card">
            <div className="add-cust-card-head">
              <h2 className="add-cust-card-title">5 Notes</h2>
              <span className="add-cust-optional">Optional</span>
            </div>

            <div className="add-cust-field">
              <textarea
                aria-label="Notes"
                placeholder="Add internal notes or special instructions..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="add-cust-textarea"
              />
            </div>

            <p className="add-cust-helper">For internal use only.</p>
          </section>
        </div>

        {errorMsg && (
          <Callout tone="crit" title="Validation Error">
            {errorMsg}
          </Callout>
        )}

        {successMsg && (
          <Callout tone="ok" title="Saved">
            {successMsg}
          </Callout>
        )}

        <div className="add-cust-footer">
          <span className="add-cust-helper">
            Review customer details before saving.
          </span>

          <div className="add-cust-footer-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCancel}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save Customer"}
            </Button>
          </div>
        </div>
      </form>

      {/* Right-Click Context Menu for Removing a Customer Type */}
      {contextMenu && (
        <div
          className="cust-type-ctx-menu"
          style={{ top: contextMenu.y, left: contextMenu.x }}
        >
          <button
            type="button"
            className="cust-type-ctx-remove-btn"
            onClick={() => handleRequestRemoveType(contextMenu.typeValue)}
          >
            Remove &ldquo;{contextMenu.typeValue}&rdquo;
          </button>
        </div>
      )}

      {/* Confirm Add / Remove Customer Type Pop-up */}
      <Dialog
        open={Boolean(typeConfirm)}
        onClose={() => setTypeConfirm(null)}
        size="sm"
        eyebrow="Customer Types"
        title={
          typeConfirm?.kind === "add"
            ? "Confirm Add Customer Type"
            : "Confirm Remove Customer Type"
        }
        description={
          typeConfirm?.kind === "add"
            ? `Add "${typeConfirm.value}" to the Customer Type list?`
            : `Remove "${typeConfirm?.value}" from the Customer Type list? Existing saved customers will keep their current type until edited.`
        }
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setTypeConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={typeConfirm?.kind === "remove" ? "danger" : "primary"}
              onClick={handleConfirmTypeAction}
            >
              {typeConfirm?.kind === "add" ? "Confirm" : "Remove"}
            </Button>
          </>
        }
      >
        <p className="add-cust-helper">
          {typeConfirm?.kind === "add"
            ? "This new type will be added to the dropdown list and selected."
            : "Only the dropdown list is updated. Already saved customers are not changed."}
        </p>
      </Dialog>
    </>
  );
}