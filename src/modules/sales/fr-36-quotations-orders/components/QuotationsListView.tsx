"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { Badge, type BadgeTone } from "@/shared/components/ui/Badge";
import { Button, buttonClassName } from "@/shared/components/ui/Button";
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

const STATUS_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Status: All statuses" },
  { value: "Sent", label: "Sent" },
  { value: "Approved", label: "Approved" },
  { value: "Pending", label: "Pending" },
  { value: "Expired", label: "Expired" },
  { value: "Converted", label: "Converted" },
  { value: "Draft", label: "Draft" },
];

const DATE_RANGE_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Date Range: All dates" },
  { value: "LAST_7", label: "Last 7 days" },
  { value: "LAST_30", label: "Last 30 days" },
  { value: "THIS_MONTH", label: "This month" },
];

function formatAmountLkr(value: number): string {
  return Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getStatusBadgeTone(status: QuotationStatus): BadgeTone {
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

export function QuotationsListView({
  basePath = "/sales/quotations-orders",
}: {
  basePath?: string;
}) {
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateRange, setDateRange] = useState("ALL");
  const [bannerMsg, setBannerMsg] = useState("");
  const [convertTarget, setConvertTarget] = useState<QuotationRecord | null>(
    null
  );

  const normalizedBase = basePath.endsWith("/")
    ? basePath.slice(0, -1)
    : basePath;

  const loadData = useCallback(async () => {
    setLoading(true);
    const items = await fetchQuotations();
    setQuotations(items);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const metrics = useMemo(() => {
    return {
      total: quotations.length,
      pending: quotations.filter(
        (q) => q.status === "Pending" || q.status === "Sent"
      ).length,
      approved: quotations.filter((q) => q.status === "Approved").length,
      expired: quotations.filter((q) => q.status === "Expired").length,
    };
  }, [quotations]);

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

  const handleExportCsv = () => {
    const rows = [
      ["Quote No.", "Date", "Customer", "Valid Until", "Total (LKR)", "Status"],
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

  const handleConfirmConvert = async () => {
    if (!convertTarget) return;
    await convertQuotationToOrder(convertTarget.id);
    setQuotations((prev) =>
      prev.map((item) =>
        item.id === convertTarget.id ? { ...item, status: "Converted" } : item
      )
    );
    setBannerMsg(
      `Quotation ${convertTarget.quoteNo} converted to Sales Order successfully.`
    );
    setConvertTarget(null);
  };

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Quotations</h1>
          <p className={styles.subtitle}>
            Create, review, and track customer timber price quotations.
          </p>
        </div>

        <div className={styles.headerActions}>
          <Button
            type="button"
            variant="secondary"
            leftIcon={<Icon name="download" size={16} />}
            onClick={handleExportCsv}
          >
            Export Doc
          </Button>

          <Link
            href={`${normalizedBase}/new`}
            className={`${styles.btnLinkReset} ${buttonClassName({
              variant: "primary",
            })}`}
          >
            <Icon name="plus" size={16} />
            <span>New Quotation</span>
          </Link>
        </div>
      </div>

      {bannerMsg && (
        <Callout tone="ok" title="Quotation Converted">
          {bannerMsg}
        </Callout>
      )}

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Total Quotations</span>
          <span className={styles.kpiValue}>{metrics.total}</span>
          <span className={styles.kpiSub}>All generated quotes</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Pending Approval</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueWarn}`}>
            {metrics.pending}
          </span>
          <span className={styles.kpiSub}>Awaiting customer response</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Approved</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueOk}`}>
            {metrics.approved}
          </span>
          <span className={styles.kpiSub}>Ready to convert to order</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Expired</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueCrit}`}>
            {metrics.expired}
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
          options={STATUS_OPTIONS}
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
              <th>Date</th>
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

                return (
                  <tr key={row.id}>
                    <td className={styles.codeCell}>{row.quoteNo}</td>
                    <td>{row.date}</td>
                    <td className={styles.nameCell}>{row.customerName}</td>
                    <td>{row.validUntil}</td>
                    <td className={styles.amountCell}>
                      {formatAmountLkr(row.totalLkr)}
                    </td>
                    <td>
                      <Badge tone={getStatusBadgeTone(row.status)}>
                        {row.status}
                      </Badge>
                    </td>
                    <td>
                      <div className={styles.actionGroup}>
                        <Link
                          href={`${normalizedBase}/${row.id}`}
                          className={styles.rowLink}
                        >
                          View
                        </Link>

                        {canEdit && (
                          <>
                            <span className={styles.actionSep}>/</span>
                            <Link
                              href={`${normalizedBase}/${row.id}/edit`}
                              className={styles.rowLink}
                            >
                              Edit
                            </Link>
                          </>
                        )}

                        {canConvert && (
                          <>
                            <span className={styles.actionSep}>/</span>
                            <button
                              type="button"
                              className={styles.rowLink}
                              onClick={() => setConvertTarget(row)}
                            >
                              Convert
                            </button>
                          </>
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
            Use status filters to find quotations awaiting customer approval
          </span>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Quotation to Sales Order"
        description={
          convertTarget
            ? `Convert approved quotation ${convertTarget.quoteNo} for ${convertTarget.customerName} (${formatAmountLkr(convertTarget.totalLkr)} LKR) into a Sales Order?`
            : ""
        }
        confirmLabel="Convert to Order"
        tone="primary"
        onConfirm={handleConfirmConvert}
      />
    </div>
  );
}