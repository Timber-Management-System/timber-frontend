"use client";

import React, { useState } from "react";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";
import { Callout } from "@/shared/components/ui/Callout";
import { DataTable, tableStyles } from "@/shared/components/ui/DataTable";
import { Dialog } from "@/shared/components/ui/Dialog";

import "./CustomerListView.css";

export interface TaxDocumentItem {
  id: string;
  fileName: string;
  uploadedDate: string;
  sizeLabel: string;
}

export interface TaxAuditEntry {
  id: string;
  date: string;
  updatedBy: string;
  changeDescription: string;
  previousValue: string;
  newValue: string;
}

export interface CustomerTaxProfile {
  customerCode: string;
  customerName: string;
  idOrBrNumber: string;
  customerType: string;
  registrationBadge: string;
  taxType: string;
  tinOrVatNumber: string;
  applicableTaxRate: number;
  verificationStatus: string;
  lastChecked: string;
  registeredLegalEntityName: string;
  svatRegistrationNo: string;
  effectiveRegistrationDate: string;
  documents: TaxDocumentItem[];
  auditLog: TaxAuditEntry[];
}

export function TaxDetailsModal({
  open,
  taxProfile,
  onClose,
  onEditTax,
}: {
  open: boolean;
  taxProfile: CustomerTaxProfile;
  onClose: () => void;
  onEditTax?: () => void;
}) {
  const [previewDoc, setPreviewDoc] = useState<TaxDocumentItem | null>(null);

  const handleDownloadDoc = (doc: TaxDocumentItem) => {
    const content = `TimberTrack Tax Document Record\nCustomer: ${taxProfile.customerName} (${taxProfile.customerCode})\nFile: ${doc.fileName}\nUploaded: ${doc.uploadedDate}\nSize: ${doc.sizeLabel}\n`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = doc.fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        setPreviewDoc(null);
        onClose();
      }}
      size="lg"
      bodyTone="sections"
      eyebrow={`Customers / ${taxProfile.customerCode} / Tax Details`}
      title={
        <span className="tax-title-line">
          <span>Customer Tax Details</span>
          <Badge tone="ok">
            {taxProfile.registrationBadge || "VAT Registered"}
          </Badge>
        </span>
      }
      description={`${taxProfile.customerCode} • ${taxProfile.customerName} • ID/BR - ${taxProfile.idOrBrNumber} • ${taxProfile.customerType}`}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setPreviewDoc(null);
              onClose();
            }}
          >
            ← Back to Profile
          </Button>
          {onEditTax && (
            <Button type="button" variant="primary" onClick={onEditTax}>
              Edit Tax Details
            </Button>
          )}
        </>
      }
    >
      {previewDoc && (
        <Callout tone="ok" title="Document Preview">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <span>
              Viewing document: <strong>{previewDoc.fileName}</strong> (
              {previewDoc.uploadedDate} • {previewDoc.sizeLabel})
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setPreviewDoc(null)}
            >
              Dismiss
            </Button>
          </div>
        </Callout>
      )}

      {/* 4 Summary Cards */}
      <div className="tax-kpi-grid">
        <div className="tax-kpi-card">
          <span className="tax-kpi-label">Tax Type</span>
          <span className="tax-kpi-value">{taxProfile.taxType}</span>
          <span className="tax-kpi-sub">Registered commercial entity</span>
        </div>

        <div className="tax-kpi-card">
          <span className="tax-kpi-label">TIN / VAT Number</span>
          <span className="tax-kpi-value">{taxProfile.tinOrVatNumber}</span>
          <span className="tax-kpi-sub">IRD verified number</span>
        </div>

        <div className="tax-kpi-card">
          <span className="tax-kpi-label">Applicable Tax Rate</span>
          <span className="tax-kpi-value">
            {Number(taxProfile.applicableTaxRate).toFixed(2)} %
          </span>
          <span className="tax-kpi-sub">Applied on taxable timber items</span>
        </div>

        <div className="tax-kpi-card">
          <span className="tax-kpi-label">Verification Status</span>
          <span className="tax-kpi-value">{taxProfile.verificationStatus}</span>
          <span className="tax-kpi-sub">
            Last checked: {taxProfile.lastChecked}
          </span>
        </div>
      </div>

      {/* Middle Two Columns */}
      <div className="tax-two-col">
        <div className="tax-section-card">
          <h3 className="tax-section-title">
            Tax Registration &amp; Compliance
          </h3>

          <div>
            <span className="tax-field-label">
              Registered Legal Entity Name
            </span>
            <div className="tax-readonly-box">
              {taxProfile.registeredLegalEntityName}
            </div>
          </div>

          <div className="tax-sub-grid">
            <div>
              <span className="tax-field-label">SVAT Registration No.</span>
              <div
                className={
                  taxProfile.svatRegistrationNo &&
                  taxProfile.svatRegistrationNo !== "Not Applicable"
                    ? "tax-readonly-box"
                    : "tax-readonly-box is-muted"
                }
              >
                {taxProfile.svatRegistrationNo || "Not Applicable"}
              </div>
            </div>

            <div>
              <span className="tax-field-label">
                Effective Registration Date
              </span>
              <div className="tax-readonly-box">
                {taxProfile.effectiveRegistrationDate}
              </div>
            </div>
          </div>

          <Callout tone="info">
            All tax invoices generated for this customer will automatically include
            the TIN/VAT registration number and apply the configured tax rate.
          </Callout>
        </div>

        <div className="tax-section-card">
          <div className="tax-section-header">
            <h3 className="tax-section-title">
              Uploaded Tax Certificates &amp; Documents
            </h3>
          </div>

          <div className="tax-doc-list">
            {taxProfile.documents.length === 0 ? (
              <div className="tax-doc-meta">No tax documents uploaded yet.</div>
            ) : (
              taxProfile.documents.map((doc) => (
                <div key={doc.id} className="tax-doc-row">
                  <div>
                    <div className="tax-doc-name">{doc.fileName}</div>
                    <div className="tax-doc-meta">
                      Uploaded on {doc.uploadedDate} • {doc.sizeLabel}
                    </div>
                  </div>

                  <div className="tax-doc-btns">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setPreviewDoc(doc)}
                    >
                      View
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDownloadDoc(doc)}
                    >
                      Download
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Audit Log */}
      <div className="tax-audit-card">
        <div className="tax-audit-top">
          <h3 className="tax-section-title">Tax Modification Audit Log</h3>
          <span className="tax-audit-hint">History of tax profile updates</span>
        </div>

        <DataTable caption="Tax Modification Audit Log" minWidth={720}>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Updated By</th>
              <th scope="col">Change Description</th>
              <th scope="col">Previous Value</th>
              <th scope="col">New Value</th>
            </tr>
          </thead>
          <tbody>
            {taxProfile.auditLog.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.date}</td>
                <td>{entry.updatedBy}</td>
                <td className={tableStyles.full}>{entry.changeDescription}</td>
                <td>{entry.previousValue}</td>
                <td>{entry.newValue}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </div>
    </Dialog>
  );
}