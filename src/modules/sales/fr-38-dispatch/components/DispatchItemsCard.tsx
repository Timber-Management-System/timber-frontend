"use client";

import React, { useMemo, useState } from "react";

export interface DispatchLineItem {
  id: string;
  species: string;
  grade: string;
  size: string;
  lotRef: string;
  orderQty: number;
  reservedQty: number;
  dispatchQty: number;
  unitPrice: number;
  discountPercent: number;
}

interface DispatchItemsCardProps {
  items: DispatchLineItem[];
  onDispatchQtyChange: (id: string, qty: number) => void;
  onRemoveItem: (id: string) => void;
  onAddItem?: () => void;
  onDownloadPdf?: () => void;
}

export function calculateItemPricing(item: DispatchLineItem) {
  const grossTotal = item.dispatchQty * item.unitPrice;
  const discountAmount = (grossTotal * item.discountPercent) / 100;
  const netTotal = Math.max(0, grossTotal - discountAmount);
  return { grossTotal, discountAmount, netTotal };
}

export default function DispatchItemsCard({
  items,
  onDispatchQtyChange,
  onRemoveItem,
  onAddItem,
  onDownloadPdf,
}: DispatchItemsCardProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.species.toLowerCase().includes(q) ||
        item.grade.toLowerCase().includes(q) ||
        item.size.toLowerCase().includes(q) ||
        item.lotRef.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const formatLkr = (val: number) =>
    `LKR ${val.toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <section
      style={{
        backgroundColor: "#fbf9f4",
        border: "1px solid #e6e1d6",
        borderRadius: "12px",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          padding: "16px 24px",
        }}
      >
        <div>
          <h3
            style={{
              margin: 0,
              fontSize: "15px",
              fontWeight: 700,
              color: "#1f2924",
            }}
          >
            Delivery &amp; Dispatch Items
          </h3>
          <p style={{ margin: "2px 0 0", fontSize: "11px", color: "#6d736f" }}>
            Showing {filteredItems.length} of {items.length} records
          </p>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search timber..."
            aria-label="Search timber"
            style={{
              height: "36px",
              width: "190px",
              padding: "0 12px",
              borderRadius: "8px",
              border: "1px solid #dcd7cc",
              backgroundColor: "#ffffff",
              color: "#1f2924",
              fontSize: "12px",
            }}
          />

          <button
            type="button"
            onClick={onAddItem}
            style={{
              height: "36px",
              padding: "0 14px",
              borderRadius: "8px",
              border: "1px solid #dcd7cc",
              backgroundColor: "#ffffff",
              color: "#1f2924",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            + Add New Price
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            style={{
              height: "36px",
              padding: "0 16px",
              borderRadius: "8px",
              border: "1px solid #184e37",
              backgroundColor: "#184e37",
              color: "#ffffff",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            ↓ Download PDF
          </button>
        </div>
      </div>

      <div style={{ width: "100%", overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "13px",
          }}
        >
          <thead>
            <tr
              style={{
                backgroundColor: "#f4f1ea",
                color: "#5c625e",
                borderTop: "1px solid #e6e1d6",
                borderBottom: "1px solid #e6e1d6",
                textAlign: "left",
                fontSize: "11px",
                fontWeight: 700,
              }}
            >
              <th style={{ padding: "10px 8px 10px 24px" }}>No.</th>
              <th style={{ padding: "10px 12px" }}>Timber Species</th>
              <th style={{ padding: "10px 12px" }}>Grade</th>
              <th style={{ padding: "10px 12px" }}>Size</th>
              <th style={{ padding: "10px 12px" }}>Unit Price</th>
              <th style={{ padding: "10px 12px" }}>Discount</th>
              <th style={{ padding: "10px 12px" }}>Final Price</th>
              <th style={{ padding: "10px 12px" }}>Delivery &amp; Dispatch Qty</th>
              <th style={{ padding: "10px 24px 10px 12px", textAlign: "right" }}>
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {filteredItems.map((item, idx) => {
              const { netTotal } = calculateItemPricing(item);
              const isMenuOpen = openMenuId === item.id;

              return (
                <tr
                  key={item.id}
                  style={{
                    borderBottom: "1px solid #ece7dc",
                    color: "#1f2924",
                  }}
                >
                  <td style={{ padding: "12px 8px 12px 24px", color: "#6d736f" }}>
                    {idx + 1}
                  </td>
                  <td style={{ padding: "12px", fontWeight: 700 }}>
                    {item.species}
                  </td>
                  <td style={{ padding: "12px" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "3px 10px",
                        borderRadius: "9999px",
                        backgroundColor: "#f3efe6",
                        color: "#3f4642",
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      <span
                        style={{
                          width: "6px",
                          height: "6px",
                          borderRadius: "9999px",
                          backgroundColor: "currentColor",
                        }}
                      />
                      Grade {item.grade}
                    </span>
                  </td>
                  <td style={{ padding: "12px", color: "#3f4642" }}>
                    {item.size}
                  </td>
                  <td style={{ padding: "12px", fontWeight: 600 }}>
                    {formatLkr(item.unitPrice)}
                  </td>
                  <td style={{ padding: "12px" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "3px 10px",
                        borderRadius: "9999px",
                        backgroundColor: "#f7efe6",
                        color: "#9a5b13",
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      <span
                        style={{
                          width: "6px",
                          height: "6px",
                          borderRadius: "9999px",
                          backgroundColor: "currentColor",
                        }}
                      />
                      {item.discountPercent}% OFF
                    </span>
                  </td>
                  <td style={{ padding: "12px", fontWeight: 700 }}>
                    {formatLkr(netTotal)}
                  </td>
                  <td style={{ padding: "12px" }}>
                    <input
                      aria-label="Dispatch quantity" type="number"
                      min={0}
                      max={item.reservedQty}
                      value={item.dispatchQty}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        onDispatchQtyChange(
                          item.id,
                          Math.min(val, item.reservedQty)
                        );
                      }}
                      style={{
                        width: "64px",
                        height: "32px",
                        padding: "0 8px",
                        borderRadius: "8px",
                        border: "1px solid #dcd7cc",
                        backgroundColor: "#ffffff",
                        color: "#1f2924",
                        fontSize: "13px",
                      }}
                    />
                  </td>
                  <td
                    style={{
                      padding: "12px 24px 12px 12px",
                      textAlign: "right",
                      position: "relative",
                    }}
                  >
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        style={{
                          height: "28px",
                          padding: "0 10px",
                          borderRadius: "8px",
                          border: "1px solid #dcd7cc",
                          backgroundColor: "#ffffff",
                          color: "#3f4642",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Remove
                      </button>

                      <button
                        type="button"
                        aria-label={`More actions for ${item.species}`}
                        onClick={() =>
                          setOpenMenuId(isMenuOpen ? null : item.id)
                        }
                        style={{
                          width: "28px",
                          height: "28px",
                          borderRadius: "8px",
                          border: "none",
                          backgroundColor: "transparent",
                          color: "#5c625e",
                          fontSize: "14px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        •••
                      </button>
                    </div>

                    {isMenuOpen && (
                      <div
                        style={{
                          position: "absolute",
                          right: "24px",
                          top: "44px",
                          zIndex: 20,
                          minWidth: "165px",
                          padding: "6px",
                          borderRadius: "10px",
                          border: "1px solid #e6e1d6",
                          backgroundColor: "#fbf9f4",
                          boxShadow: "0 8px 20px rgba(16, 24, 20, 0.08)",
                          textAlign: "left",
                          fontSize: "12px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onDispatchQtyChange(item.id, item.reservedQty);
                            setOpenMenuId(null);
                          }}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "6px 10px",
                            border: "none",
                            borderRadius: "6px",
                            backgroundColor: "transparent",
                            color: "#1f2924",
                            textAlign: "left",
                            cursor: "pointer",
                          }}
                        >
                          Fill Max Reserved ({item.reservedQty})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveItem(item.id);
                            setOpenMenuId(null);
                          }}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "6px 10px",
                            border: "none",
                            borderRadius: "6px",
                            backgroundColor: "transparent",
                            color: "#b91c1c",
                            textAlign: "left",
                            cursor: "pointer",
                          }}
                        >
                          Remove Item
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}