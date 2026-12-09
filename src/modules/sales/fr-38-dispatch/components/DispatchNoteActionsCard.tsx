"use client";

import React from "react";
import { DispatchLineItem } from "./DispatchItemsCard";

export interface GeneratedDispatchNote {
  noteNumber: string;
  orderNo: string;
  customerName: string;
  customerMobile: string;
  deliveryAddress: string;
  deliveryDate: string;
  status: string;
  vehicle: string;
  driver: string;
  items: DispatchLineItem[];
  grandTotal: number;
}

interface DispatchNoteActionsCardProps {
  orderNo: string;
  deliveryDate: string;
  generatedNote: GeneratedDispatchNote | null;
  statusMessage: string;
  onCancel: () => void;
  onSave: () => void;
  onGenerateNote: () => void;
  onDownloadPdf: () => void;
}

function formatSlashDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length === 3) {
    return `${parts[2]} / ${parts[1]} / ${parts[0]}`;
  }
  return isoDate || "-";
}

export default function DispatchNoteActionsCard({
  orderNo,
  deliveryDate,
  generatedNote,
  statusMessage,
  onCancel,
  onSave,
  onGenerateNote,
  onDownloadPdf,
}: DispatchNoteActionsCardProps) {
  const secondaryBtnStyle: React.CSSProperties = {
    height: "32px",
    padding: "0 12px",
    borderRadius: "8px",
    border: "1px solid #dcd7cc",
    backgroundColor: "#ffffff",
    color: "#3f4642",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
  };

  const totalDispatchedPieces = generatedNote
    ? generatedNote.items.reduce((acc, item) => acc + item.dispatchQty, 0)
    : 0;

  return (
    <section
      style={{
        backgroundColor: "#fbf9f4",
        border: "1px solid #e6e1d6",
        borderRadius: "12px",
        padding: "16px 24px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          fontSize: "11px",
          color: "#5c625e",
        }}
      >
        <span>
          Note number:{" "}
          <em style={{ fontStyle: "italic", color: "#1f2924" }}>
            {generatedNote ? generatedNote.noteNumber : "assigned on generation"}
          </em>{" "}
          | Order: <strong>{orderNo || "-"}</strong> | Delivery:{" "}
          <strong>{deliveryDate || "-"}</strong>
        </span>

        <span>
          Click Generate Dispatch Note to preview or PDF to generate &amp;
          download.
        </span>
      </div>

      {generatedNote && (
        <div
          style={{
            border: "1px solid #e2ddd2",
            borderRadius: "8px",
            backgroundColor: "#ffffff",
            padding: "28px 32px",
            color: "#1f2924",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              borderBottom: "1px solid #e6e2d8",
              paddingBottom: "14px",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "16px",
                  fontWeight: 700,
                  letterSpacing: "0.02em",
                  color: "#18201c",
                }}
              >
                DELIVERY &amp; DISPATCH NOTE
              </div>
              <div
                style={{
                  marginTop: "6px",
                  fontSize: "13px",
                  fontWeight: 700,
                  color: "#1f2924",
                }}
              >
                {generatedNote.noteNumber}
              </div>
            </div>

            <div style={{ fontSize: "12px", color: "#6d736f" }}>
              Delivery copy
            </div>
          </div>

          {/* Meta Row: Sales Order | Delivery Date | Status */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "12px 24px",
              borderBottom: "1px solid #e6e2d8",
              paddingBottom: "14px",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: "#6d736f",
                }}
              >
                SALES ORDER
              </div>
              <div
                style={{
                  marginTop: "4px",
                  fontSize: "13px",
                  fontWeight: 700,
                  color: "#1f2924",
                }}
              >
                {generatedNote.orderNo}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: "#6d736f",
                }}
              >
                DELIVERY DATE
              </div>
              <div
                style={{
                  marginTop: "4px",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#1f2924",
                }}
              >
                {formatSlashDate(generatedNote.deliveryDate)}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: "#6d736f",
                }}
              >
                STATUS
              </div>
              <div
                style={{
                  marginTop: "4px",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#1f2924",
                }}
              >
                {generatedNote.status}
              </div>
            </div>
          </div>

          {/* Deliver To & Vehicle / Driver */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.6fr 1fr",
              gap: "16px 32px",
            }}
          >
            <div
              style={{ display: "flex", flexDirection: "column", gap: "3px" }}
            >
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: "#6d736f",
                  marginBottom: "2px",
                }}
              >
                DELIVER TO
              </div>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: 700,
                  color: "#1f2924",
                }}
              >
                {generatedNote.customerName}
              </div>
              <div style={{ fontSize: "12px", color: "#3f4642" }}>
                {generatedNote.deliveryAddress}
              </div>
              <div style={{ fontSize: "12px", color: "#3f4642" }}>
                Mobile: {generatedNote.customerMobile}
              </div>
            </div>

            <div
              style={{ display: "flex", flexDirection: "column", gap: "8px" }}
            >
              <div>
                <div
                  style={{
                    fontSize: "10px",
                    fontWeight: 600,
                    letterSpacing: "0.05em",
                    textTransform: "uppercase",
                    color: "#6d736f",
                  }}
                >
                  VEHICLE
                </div>
                <div
                  style={{
                    marginTop: "2px",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#1f2924",
                  }}
                >
                  {generatedNote.vehicle}
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: "10px",
                    fontWeight: 600,
                    letterSpacing: "0.05em",
                    textTransform: "uppercase",
                    color: "#6d736f",
                  }}
                >
                  DRIVER
                </div>
                <div
                  style={{
                    marginTop: "2px",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#1f2924",
                  }}
                >
                  {generatedNote.driver}
                </div>
              </div>
            </div>
          </div>

          {/* Dispatched Items Table */}
          <div>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                color: "#3f4642",
                marginBottom: "8px",
              }}
            >
              DISPATCHED ITEMS
            </div>

            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "12px",
                border: "1px solid #d8d3c8",
              }}
            >
              <thead>
                <tr
                  style={{
                    backgroundColor: "#f3f1ec",
                    color: "#1f2924",
                    textAlign: "left",
                    fontSize: "11px",
                    fontWeight: 700,
                  }}
                >
                  <th
                    style={{
                      padding: "8px 10px",
                      borderBottom: "1px solid #d8d3c8",
                    }}
                  >
                    No.
                  </th>
                  <th
                    style={{
                      padding: "8px 10px",
                      borderBottom: "1px solid #d8d3c8",
                    }}
                  >
                    Species
                  </th>
                  <th
                    style={{
                      padding: "8px 10px",
                      borderBottom: "1px solid #d8d3c8",
                    }}
                  >
                    Grade
                  </th>
                  <th
                    style={{
                      padding: "8px 10px",
                      borderBottom: "1px solid #d8d3c8",
                    }}
                  >
                    Size (in)
                  </th>
                  <th
                    style={{
                      padding: "8px 10px",
                      borderBottom: "1px solid #d8d3c8",
                    }}
                  >
                    Lot / Stock Ref.
                  </th>
                  <th
                    style={{
                      padding: "8px 10px",
                      borderBottom: "1px solid #d8d3c8",
                      textAlign: "right",
                    }}
                  >
                    Qty (pcs)
                  </th>
                </tr>
              </thead>
              <tbody>
                {generatedNote.items.map((item, idx) => (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: "1px solid #e5e0d5",
                      color: "#1f2924",
                    }}
                  >
                    <td style={{ padding: "8px 10px", color: "#5c625e" }}>
                      {idx + 1}
                    </td>
                    <td style={{ padding: "8px 10px" }}>{item.species}</td>
                    <td style={{ padding: "8px 10px" }}>{item.grade}</td>
                    <td style={{ padding: "8px 10px" }}>
                      {item.size.replace(/×/g, " - ")}
                    </td>
                    <td style={{ padding: "8px 10px", color: "#3f4642" }}>
                      {item.lotRef}
                    </td>
                    <td style={{ padding: "8px 10px", textAlign: "right" }}>
                      {item.dispatchQty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div
              style={{
                marginTop: "8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "11px",
                color: "#5c625e",
              }}
            >
              <span>{generatedNote.items.length} line items</span>
              <span style={{ fontWeight: 700, color: "#1f2924" }}>
                Total dispatched: {totalDispatchedPieces} pieces
              </span>
            </div>
          </div>

          {/* Handover Confirmation Signature Block */}
          <div
            style={{
              borderTop: "1px solid #e6e2d8",
              paddingTop: "14px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "#6d736f",
              }}
            >
              HANDOVER CONFIRMATION
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1.4fr 1fr",
                gap: "12px 32px",
                fontSize: "11px",
                color: "#3f4642",
              }}
            >
              <div
                style={{
                  borderBottom: "1px solid #8a908c",
                  paddingBottom: "4px",
                }}
              >
                Prepared by
              </div>
              <div
                style={{
                  borderBottom: "1px solid #8a908c",
                  paddingBottom: "4px",
                }}
              >
                Date:
              </div>

              <div
                style={{
                  borderBottom: "1px solid #8a908c",
                  paddingBottom: "4px",
                }}
              >
                Driver signature
              </div>
              <div
                style={{
                  borderBottom: "1px solid #8a908c",
                  paddingBottom: "4px",
                }}
              >
                Date:
              </div>

              <div
                style={{
                  borderBottom: "1px solid #8a908c",
                  paddingBottom: "4px",
                }}
              >
                Received by
              </div>
              <div
                style={{
                  borderBottom: "1px solid #8a908c",
                  paddingBottom: "4px",
                }}
              >
                Date:
              </div>
            </div>
          </div>
        </div>
      )}

      {statusMessage && (
        <p
          style={{
            margin: 0,
            fontSize: "11px",
            fontWeight: 600,
            color: "#184e37",
          }}
        >
          {statusMessage}
        </p>
      )}

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: "8px",
        }}
      >
        <button type="button" onClick={onCancel} style={secondaryBtnStyle}>
          Cancel
        </button>

        <button type="button" onClick={onSave} style={secondaryBtnStyle}>
          Save
        </button>

        <button
          type="button"
          onClick={onGenerateNote}
          style={{
            height: "32px",
            padding: "0 14px",
            borderRadius: "8px",
            border: "1px solid #184e37",
            backgroundColor: "#184e37",
            color: "#ffffff",
            fontSize: "12px",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          + Generate Dispatch Note
        </button>

        <button type="button" onClick={onDownloadPdf} style={secondaryBtnStyle}>
          PDF
        </button>
      </div>
    </section>
  );
}