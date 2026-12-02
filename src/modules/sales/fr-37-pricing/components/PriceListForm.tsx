"use client";

import type { FormEvent } from "react";
import type { PriceFormData } from "../types/pricing";

interface PriceListFormProps {
  open: boolean;
  formData: PriceFormData;
  setFormData: (data: PriceFormData) => void;
  onSave: () => void;
  onCancel: () => void;
  isEditing: boolean;
}

export default function PriceListForm({
  open,
  formData,
  setFormData,
  onSave,
  onCancel,
  isEditing,
}: PriceListFormProps) {
  if (!open) return null;

  const unitPrice = Math.max(0, Number(formData.price) || 0);
  const discount = Math.min(100, Math.max(0, Number(formData.discount) || 0));
  const finalPrice = unitPrice - (unitPrice * discount) / 100;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave();
  };

  const fieldInputStyle = {
    width: "100%",
    height: 42,
    padding: "0 12px",
    borderRadius: "var(--radius-control, 10px)",
    border: "1px solid var(--tt-border-default, #EAE4D8)",
    background: "var(--tt-surface-card, #FFFFFF)",
    color: "var(--tt-text-primary, #24201C)",
    fontSize: "var(--text-sm, 14px)",
    outline: "none",
    boxSizing: "border-box" as const,
  };

  const labelStyle = {
    display: "block",
    marginBottom: 6,
    fontSize: "var(--text-xs, 12px)",
    fontWeight: 700,
    color: "var(--tt-text-secondary, #514A42)",
  };

  return (
    <div
      onClick={onCancel}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        background: "rgba(18, 28, 22, 0.55)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 540,
          borderRadius: "var(--radius-panel, 16px)",
          border: "1px solid var(--tt-border-default, #EAE4D8)",
          background: "var(--tt-surface-card, #FFFFFF)",
          boxShadow: "var(--shadow-pop, 0 20px 45px rgba(0,0,0,0.18))",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            padding: "20px 24px 14px",
            borderBottom: "1px solid var(--tt-divider, #EAE4D8)",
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
              {isEditing ? "Edit Timber Price" : "Add New Timber Price"}
            </h2>
            <p
              style={{
                margin: "4px 0 0",
                fontSize: "var(--text-xs, 12px)",
                color: "var(--tt-text-muted, #8A8175)",
              }}
            >
              Enter timber species, grade, size, unit price, and discount.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            style={{
              width: 34,
              height: 34,
              border: 0,
              borderRadius: "var(--radius-control, 8px)",
              background: "transparent",
              color: "var(--tt-text-muted, #8A8175)",
              cursor: "pointer",
              fontSize: 16,
            }}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div
            style={{
              padding: "20px 24px",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 14,
              }}
            >
              <div>
                <label style={labelStyle}>
                  Timber Species <span style={{ color: "#DC2626" }}>*</span>
                </label>
                <input
                  type="text"
                  list="timber-species-list"
                  placeholder="e.g. Teak"
                  value={formData.species}
                  onChange={(e) =>
                    setFormData({ ...formData, species: e.target.value })
                  }
                  style={fieldInputStyle}
                />
                <datalist id="timber-species-list">
                  <option value="Teak" />
                  <option value="Mahogany" />
                  <option value="Jack" />
                  <option value="Burutha" />
                  <option value="Kumbuk" />
                </datalist>
              </div>

              <div>
                <label style={labelStyle}>
                  Grade <span style={{ color: "#DC2626" }}>*</span>
                </label>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 8,
                  }}
                >
                  {["A", "B", "C"].map((g) => {
                    const active = formData.grade === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setFormData({ ...formData, grade: g })}
                        style={{
                          height: 42,
                          borderRadius: "var(--radius-control, 10px)",
                          border: active
                            ? "1px solid var(--tt-green-700, #1E6B47)"
                            : "1px solid var(--tt-border-default, #EAE4D8)",
                          background: active
                            ? "var(--tt-green-700, #1E6B47)"
                            : "var(--tt-surface-subtle, #FDFBF7)",
                          color: active
                            ? "#FFFFFF"
                            : "var(--tt-text-primary, #24201C)",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label style={labelStyle}>
                  Size <span style={{ color: "#DC2626" }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 2x4"
                  value={formData.size}
                  onChange={(e) =>
                    setFormData({ ...formData, size: e.target.value })
                  }
                  style={fieldInputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>
                  Unit Price (LKR) <span style={{ color: "#DC2626" }}>*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="1200.00"
                  value={formData.price}
                  onChange={(e) =>
                    setFormData({ ...formData, price: e.target.value })
                  }
                  style={fieldInputStyle}
                />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Discount (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="0"
                  value={formData.discount}
                  onChange={(e) =>
                    setFormData({ ...formData, discount: e.target.value })
                  }
                  style={fieldInputStyle}
                />
              </div>
            </div>

            {/* Live Final Price Preview */}
            <div
              style={{
                padding: "14px 16px",
                borderRadius: "var(--radius-item, 12px)",
                border: "1px solid var(--tt-green-100, #DCE9DF)",
                background: "var(--ok-bg, #F0F7F2)",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  fontSize: "var(--text-xs, 12px)",
                  fontWeight: 600,
                  color: "var(--tt-text-secondary, #514A42)",
                }}
              >
                Live Final Price Preview
              </div>
              <div
                style={{
                  marginTop: 4,
                  fontSize: "var(--text-xl, 20px)",
                  fontWeight: 800,
                  color: "var(--tt-green-700, #1E6B47)",
                }}
              >
                Final Price: LKR{" "}
                {finalPrice.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
              <div
                style={{
                  marginTop: 2,
                  fontSize: "var(--text-xs, 12px)",
                  color: "var(--tt-text-muted, #6E685F)",
                }}
              >
                {unitPrice.toFixed(2)} − {discount}% discount
              </div>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 10,
              padding: "14px 24px 20px",
              borderTop: "1px solid var(--tt-divider, #EAE4D8)",
            }}
          >
            <button
              type="button"
              onClick={onCancel}
              style={{
                height: 40,
                padding: "0 16px",
                borderRadius: "var(--radius-control, 10px)",
                border: "1px solid var(--tt-border-default, #EAE4D8)",
                background: "var(--tt-surface-card, #FFFFFF)",
                color: "var(--tt-text-secondary, #514A42)",
                fontSize: "var(--text-sm, 14px)",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              style={{
                height: 40,
                padding: "0 20px",
                borderRadius: "var(--radius-control, 10px)",
                border: "1px solid transparent",
                background: "var(--tt-green-700, #1E6B47)",
                color: "var(--tt-text-on-primary, #FFFFFF)",
                fontSize: "var(--text-sm, 14px)",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {isEditing ? "Update Price" : "Save Price"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}