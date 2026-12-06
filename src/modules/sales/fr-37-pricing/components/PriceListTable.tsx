"use client";

import { useState } from "react";
import type { PriceItem } from "../types/pricing";

interface PriceListTableProps {
  priceList: PriceItem[];
  onEdit: (item: PriceItem) => void;
  onDelete: (id: number) => void;
  onOpenExportModal?: () => void;
}

export default function PriceListTable({
  priceList,
  onEdit,
  onDelete,
  onOpenExportModal,
}: PriceListTableProps) {
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("ALL");
  const [showFilterBar, setShowFilterBar] = useState(false);

  const filteredData = priceList.filter((item) => {
    const matchesSearch =
      `${item.species} ${item.grade} ${item.size} ${item.effectiveDate}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesGrade =
      gradeFilter === "ALL" ? true : item.grade === gradeFilter;

    return matchesSearch && matchesGrade;
  });

  const formatPrice = (amount: number) =>
    `LKR ${amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const triggerPdfPrint = () => {
    if (onOpenExportModal) {
      onOpenExportModal();
    } else {
      window.print();
    }
  };

  return (
    <div style={{ width: "100%" }}>
      {/* Header Row */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: "var(--text-lg, 18px)",
              fontWeight: 800,
              color: "var(--tt-text-primary, #24201C)",
            }}
          >
            Timber Price List
          </h2>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: "var(--text-xs, 12px)",
              color: "var(--tt-text-muted, #8A8175)",
            }}
          >
            Showing {filteredData.length} of {priceList.length} records
          </p>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
          }}
        >
          <input
            type="text"
            placeholder="Search timber..."
            aria-label="Search timber"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              height: 40,
              width: 210,
              padding: "0 12px",
              borderRadius: "var(--radius-control, 10px)",
              border: "1px solid var(--tt-border-default, #EAE4D8)",
              background: "var(--tt-surface-subtle, #FDFBF7)",
              color: "var(--tt-text-primary, #24201C)",
              fontSize: "var(--text-sm, 14px)",
              outline: "none",
            }}
          />

          {/* Filter Icon Button */}
          <button
            type="button"
            aria-label="Filter by grade"
            title="Filter by grade"
            onClick={() => setShowFilterBar((prev) => !prev)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 40,
              height: 40,
              borderRadius: "var(--radius-control, 10px)",
              border: "1px solid var(--tt-border-default, #EAE4D8)",
              background:
                showFilterBar || gradeFilter !== "ALL"
                  ? "var(--tt-green-100, #E6F4EA)"
                  : "var(--tt-surface-card, #FFFFFF)",
              color:
                showFilterBar || gradeFilter !== "ALL"
                  ? "var(--tt-green-700, #1E6B47)"
                  : "var(--tt-text-secondary, #514A42)",
              cursor: "pointer",
            }}
          >
            <svg
              width={17}
              height={17}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" />
            </svg>
          </button>

          {/* Download PDF Button */}
          <button
            type="button"
            onClick={triggerPdfPrint}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              height: 40,
              padding: "0 16px",
              borderRadius: "var(--radius-control, 10px)",
              border: "1px solid transparent",
              background: "var(--tt-green-700, #1E6B47)",
              color: "#FFFFFF",
              fontSize: "var(--text-sm, 14px)",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <svg
              width={16}
              height={16}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="m7 10 5 5 5-5M12 15V3" />
            </svg>
            Download PDF
          </button>
        </div>
      </div>

      {/* Grade Filter Strip */}
      {showFilterBar && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            padding: "10px 14px",
            marginBottom: 14,
            borderRadius: "var(--radius-item, 12px)",
            border: "1px solid var(--tt-border-default, #EAE4D8)",
            background: "var(--tt-surface-subtle, #FDFBF7)",
          }}
        >
          <span
            style={{
              fontSize: "var(--text-xs, 12px)",
              fontWeight: 700,
              color: "var(--tt-text-secondary, #514A42)",
              marginRight: 4,
            }}
          >
            Grade:
          </span>
          {["ALL", "A", "B", "C"].map((g) => {
            const active = gradeFilter === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                style={{
                  height: 30,
                  padding: "0 12px",
                  borderRadius: "var(--radius-control, 8px)",
                  border: active
                    ? "1px solid var(--tt-green-700, #1E6B47)"
                    : "1px solid var(--tt-border-default, #EAE4D8)",
                  background: active
                    ? "var(--tt-green-700, #1E6B47)"
                    : "var(--tt-surface-card, #FFFFFF)",
                  color: active ? "#FFFFFF" : "var(--tt-text-secondary, #514A42)",
                  fontSize: "var(--text-xs, 12px)",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {g === "ALL" ? "All Grades" : `Grade ${g}`}
              </button>
            );
          })}
        </div>
      )}

      {/* Table */}
      <div
        style={{
          overflowX: "auto",
          border: "1px solid var(--tt-border-default, #EAE4D8)",
          borderRadius: "var(--radius-item, 12px)",
          background: "var(--tt-surface-card, #FFFFFF)",
        }}
      >
        <table
          style={{
            width: "100%",
            minWidth: 920,
            borderCollapse: "collapse",
            fontSize: "var(--text-sm, 14px)",
          }}
        >
          <thead>
            <tr
              style={{
                background: "var(--tt-surface-header, #F7F4ED)",
                borderBottom: "1px solid var(--tt-divider, #EAE4D8)",
                color: "var(--tt-text-secondary, #514A42)",
                textAlign: "left",
              }}
            >
              <th style={{ padding: "12px 14px", fontWeight: 700 }}>No.</th>
              <th style={{ padding: "12px 14px", fontWeight: 700 }}>
                Timber Species
              </th>
              <th style={{ padding: "12px 14px", fontWeight: 700 }}>Grade</th>
              <th style={{ padding: "12px 14px", fontWeight: 700 }}>Size</th>
              <th
                style={{
                  padding: "12px 14px",
                  fontWeight: 700,
                  textAlign: "right",
                }}
              >
                Unit Price
              </th>
              <th style={{ padding: "12px 14px", fontWeight: 700 }}>
                Discount
              </th>
              <th
                style={{
                  padding: "12px 14px",
                  fontWeight: 700,
                  textAlign: "right",
                }}
              >
                Final Price
              </th>
              <th style={{ padding: "12px 14px", fontWeight: 700 }}>
                Effective Date
              </th>
              <th
                style={{
                  padding: "12px 14px",
                  fontWeight: 700,
                  textAlign: "center",
                }}
              >
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {filteredData.map((item, index) => {
              const finalPrice =
                item.price - (item.price * item.discount) / 100;

              return (
                <tr
                  key={item.id}
                  style={{
                    borderBottom: "1px solid var(--tt-divider, #F0ECE4)",
                  }}
                >
                  <td
                    style={{
                      padding: "12px 14px",
                      color: "var(--tt-text-muted, #8A8175)",
                    }}
                  >
                    {index + 1}
                  </td>
                  <td
                    style={{
                      padding: "12px 14px",
                      fontWeight: 700,
                      color: "var(--tt-text-primary, #24201C)",
                    }}
                  >
                    {item.species}
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "3px 10px",
                        borderRadius: "var(--radius-full, 999px)",
                        background: "var(--tt-surface-muted, #F4EFE5)",
                        color: "var(--tt-text-secondary, #514A42)",
                        fontSize: "var(--text-xs, 12px)",
                        fontWeight: 700,
                      }}
                    >
                      Grade {item.grade}
                    </span>
                  </td>
                  <td
                    style={{
                      padding: "12px 14px",
                      color: "var(--tt-text-secondary, #514A42)",
                    }}
                  >
                    {item.size}
                  </td>
                  <td
                    style={{
                      padding: "12px 14px",
                      textAlign: "right",
                      fontWeight: 600,
                      color: "var(--tt-text-primary, #24201C)",
                    }}
                  >
                    {formatPrice(item.price)}
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    {item.discount > 0 ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "3px 10px",
                          borderRadius: "var(--radius-full, 999px)",
                          background: "var(--warn-bg, #FFF4DB)",
                          color: "var(--warn-fg, #8A5A00)",
                          fontSize: "var(--text-xs, 12px)",
                          fontWeight: 700,
                        }}
                      >
                        {item.discount}% OFF
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: "var(--text-xs, 12px)",
                          color: "var(--tt-text-muted, #8A8175)",
                        }}
                      >
                        —
                      </span>
                    )}
                  </td>
                  <td
                    style={{
                      padding: "12px 14px",
                      textAlign: "right",
                      fontWeight: 800,
                      color: "var(--tt-green-700, #1E6B47)",
                    }}
                  >
                    {formatPrice(finalPrice)}
                  </td>
                  <td
                    style={{
                      padding: "12px 14px",
                      color: "var(--tt-text-secondary, #514A42)",
                    }}
                  >
                    {item.effectiveDate}
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <button
                        type="button"
                        aria-label="Edit price"
                        title="Edit"
                        onClick={() => onEdit(item)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 32,
                          height: 32,
                          borderRadius: "var(--radius-control, 8px)",
                          border: "1px solid var(--tt-border-default, #EAE4D8)",
                          background: "var(--tt-surface-card, #FFFFFF)",
                          color: "var(--tt-green-700, #1E6B47)",
                          cursor: "pointer",
                        }}
                      >
                        <svg
                          width={15}
                          height={15}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.38 3.62a1 1 0 0 1 3 3L7.37 18.64a2 2 0 0 1-.85.51l-2.87.84a.5.5 0 0 1-.62-.62l.84-2.87a2 2 0 0 1 .5-.85z" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        aria-label="Delete price"
                        title="Delete"
                        onClick={() => onDelete(item.id)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 32,
                          height: 32,
                          borderRadius: "var(--radius-control, 8px)",
                          border: "1px solid var(--tt-crit-200, #F0DADA)",
                          background: "var(--tt-crit-50, #FFF5F5)",
                          color: "var(--tt-danger-700, #991B1B)",
                          cursor: "pointer",
                        }}
                      >
                        <svg
                          width={15}
                          height={15}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {filteredData.length === 0 && (
              <tr>
                <td
                  colSpan={9}
                  style={{
                    padding: "40px 16px",
                    textAlign: "center",
                    color: "var(--tt-text-muted, #8A8175)",
                  }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      color: "var(--tt-text-secondary, #514A42)",
                    }}
                  >
                    No price records found
                  </div>
                  <div style={{ marginTop: 4, fontSize: "var(--text-xs, 12px)" }}>
                    Try searching with another timber name or clear filters.
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}