"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { PageBody } from "@/shared/components/layout/PageBody";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { Callout } from "@/shared/components/ui/Callout";
import { ApiError, USE_MOCK_API } from "@/shared/lib/api-client";
import { useTranslateOr } from "@/web-requirements/wr-08-multi-language";

import { changePrice, loadPrices, savePrice, type Species } from "../api/pricingApi";
import PriceListForm from "./PriceListForm";
import PriceListTable from "./PriceListTable";
import type { PriceItem, PriceFormData } from "../types/pricing";

const initialData: PriceItem[] = [
  {
    id: 1,
    species: "Teak",
    grade: "A",
    size: "2x4",
    price: 1200,
    discount: 5,
    effectiveDate: "2026-11-16",
  },
  {
    id: 2,
    species: "Teak",
    grade: "A",
    size: "2x4",
    price: 1200,
    discount: 5,
    effectiveDate: "2026-11-16",
  },
  {
    id: 3,
    species: "Mahogany",
    grade: "A",
    size: "2x4",
    price: 1200,
    discount: 10,
    effectiveDate: "2026-11-16",
  },
  {
    id: 4,
    species: "Jack",
    grade: "A",
    size: "2x4",
    price: 1200,
    discount: 10,
    effectiveDate: "2026-11-16",
  },
];

const emptyForm: PriceFormData = {
  species: "",
  grade: "A",
  size: "",
  price: "",
  discount: "0",
};

export default function PricingPage() {
  const tOr = useTranslateOr();
  const [priceList, setPriceList] = useState<PriceItem[]>(USE_MOCK_API ? initialData : []);
  const [species, setSpecies] = useState<Species[]>([]);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState<PriceFormData>(emptyForm);
  const [effectiveDate, setEffectiveDate] = useState(() =>
    USE_MOCK_API ? "2026-11-16" : new Date().toLocaleDateString("en-CA"),
  );
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const fail = (e: unknown) =>
    setError(e instanceof ApiError && e.serverMessage ? e.serverMessage : "The price list could not be saved or loaded.");

  const reload = useCallback(async () => {
    const data = await loadPrices();
    setPriceList(data.items);
    setSpecies(data.species);
  }, []);

  useEffect(() => {
    if (USE_MOCK_API) return;
    loadPrices()
      .then((data) => {
        setPriceList(data.items);
        setSpecies(data.species);
      })
      .catch(fail);
  }, []);

  /** Runs a change on the server, then shows what the server now holds. */
  const run = async (change: () => Promise<void>) => {
    setError("");
    try {
      await change();
    } catch (e) {
      fail(e);
    }
    await reload().catch(fail);
  };

  const stats = useMemo(() => {
    const totalRecords = priceList.length;
    const avgDiscount =
      totalRecords > 0
        ? priceList.reduce((acc, item) => acc + item.discount, 0) / totalRecords
        : 0;
    const uniqueSpecies = Array.from(
      new Set(priceList.map((item) => item.species).filter(Boolean))
    );

    return {
      totalRecords,
      avgDiscount: `${avgDiscount.toFixed(2)}%`,
      activeSpecies:
        uniqueSpecies.length > 0 ? uniqueSpecies.join(", ") : "None",
    };
  }, [priceList]);

  const handleEffectiveDateChange = (newDate: string) => {
    setEffectiveDate(newDate);
    // Saved prices keep their own date; the new date is used for the next price saved.
    if (!USE_MOCK_API) return;
    setPriceList((prev) =>
      prev.map((item) => ({ ...item, effectiveDate: newDate }))
    );
  };

  const formatAmount = (amount: number) =>
    `LKR ${amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleDownloadPdf = () => {
    const escapePdfText = (str: string) =>
      str
        .replace(/[^\x20-\x7E]/g, "-")
        .replace(/\\/g, "\\\\")
        .replace(/\(/g, "\\(")
        .replace(/\)/g, "\\)");

    const commands: string[] = [];
    const addText = (
      text: string,
      x: number,
      y: number,
      size = 10,
      bold = false,
      rgb: [number, number, number] = [0.14, 0.13, 0.11]
    ) => {
      commands.push("BT");
      commands.push(`/${bold ? "F2" : "F1"} ${size} Tf`);
      commands.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg`);
      commands.push(`1 0 0 1 ${x} ${y} Tm`);
      commands.push(`(${escapePdfText(text)}) Tj`);
      commands.push("ET");
    };

    const addLine = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      width = 1,
      rgb: [number, number, number] = [0.85, 0.82, 0.77]
    ) => {
      commands.push(`${width} w`);
      commands.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} RG`);
      commands.push(`${x1} ${y1} m ${x2} ${y2} l S`);
    };

    const addRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      rgb: [number, number, number]
    ) => {
      commands.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg`);
      commands.push(`${x} ${y} ${w} ${h} re f`);
    };

    // Header (A4: 595 x 842 pt)
    addText("TimberTrack", 40, 795, 20, true, [0.12, 0.42, 0.28]);
    addText("TIMBER MANAGEMENT SYSTEM", 40, 778, 9, true, [0.43, 0.41, 0.37]);
    addText("OFFICIAL TIMBER PRICE LIST", 40, 756, 13, true);

    addText(`Effective Date: ${effectiveDate}`, 415, 795, 10, true);
    addText("Price Basis: Per m3 (LKR)", 415, 780, 9.5, false);
    addText(`Total Items: ${priceList.length}`, 415, 765, 9.5, false);

    addLine(40, 744, 555, 744, 1.8, [0.12, 0.42, 0.28]);

    // Table Header
    let y = 718;
    addRect(40, y - 6, 515, 22, [0.96, 0.94, 0.9]);
    addText("No.", 46, y, 9.5, true);
    addText("Timber Species", 76, y, 9.5, true);
    addText("Grade", 180, y, 9.5, true);
    addText("Size", 240, y, 9.5, true);
    addText("Unit Price", 300, y, 9.5, true);
    addText("Discount", 390, y, 9.5, true);
    addText("Final Price", 465, y, 9.5, true);
    addLine(40, y - 6, 555, y - 6, 1, [0.12, 0.42, 0.28]);

    // Table Rows
    y -= 24;
    priceList.forEach((item, idx) => {
      if (y < 140) return;
      const finalPrice = item.price - (item.price * item.discount) / 100;
      addText(String(idx + 1), 46, y, 9.5);
      addText(item.species, 76, y, 9.5, true);
      addText(`Grade ${item.grade}`, 180, y, 9.5);
      addText(item.size, 240, y, 9.5);
      addText(formatAmount(item.price), 300, y, 9.5);
      addText(item.discount > 0 ? `${item.discount}% OFF` : "-", 390, y, 9.5);
      addText(formatAmount(finalPrice), 465, y, 9.5, true, [0.12, 0.42, 0.28]);
      addLine(40, y - 7, 555, y - 7, 0.5, [0.9, 0.88, 0.84]);
      y -= 22;
    });

    // Footer Notes & Signatures
    const footerY = Math.max(y - 24, 130);
    addLine(40, footerY + 14, 555, footerY + 14, 0.8);
    addText("Notes:", 40, footerY, 9.5, true);
    addText(
      `- All prices are quoted in LKR per m3 and are valid from ${effectiveDate}.`,
      40,
      footerY - 14,
      8.5
    );
    addText(
      "- Prices are subject to stock availability and standard TimberTrack terms.",
      40,
      footerY - 27,
      8.5
    );

    const sigY = footerY - 75;
    addLine(40, sigY + 12, 190, sigY + 12, 0.8, [0.32, 0.29, 0.26]);
    addText("Prepared By", 40, sigY, 9, true);

    addLine(405, sigY + 12, 555, sigY + 12, 0.8, [0.32, 0.29, 0.26]);
    addText("Authorized Signature", 455, sigY, 9, true);

    const stream = commands.join("\n");

    const objects = [
      "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
      "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
      "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj",
      `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
      "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
      "6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj",
    ];

    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [0];
    for (const obj of objects) {
      offsets.push(pdf.length);
      pdf += obj + "\n";
    }

    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

    const blob = new Blob([pdf], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `TimberTrack-Price-List-${effectiveDate}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAdd = () => {
    setFormData(emptyForm);
    setIsEditing(false);
    setEditingId(null);
    setShowForm(true);
  };

  const handleSave = () => {
    if (
      !formData.species.trim() ||
      !formData.size.trim() ||
      !formData.price.trim()
    ) {
      alert("Please fill in all required fields.");
      return;
    }

    const price = Number(formData.price);
    const discount = Number(formData.discount);

    if (!Number.isFinite(price) || price <= 0) {
      alert("Please enter a valid positive price.");
      return;
    }

    if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      alert("Discount must be between 0 and 100.");
      return;
    }

    if (!USE_MOCK_API) {
      const match = species.find((x) => x.name.toLowerCase() === formData.species.trim().toLowerCase());
      if (!match) {
        alert(`Unknown species. Choose one of: ${species.map((x) => x.name).join(", ")}.`);
        return;
      }
      const current = isEditing ? priceList.find((item) => item.id === editingId) : undefined;
      const input = {
        species: match.name,
        grade: formData.grade,
        size: formData.size.trim(),
        price,
        discount,
        effectiveDate,
      };
      void run(() => savePrice(input, match.id, current));
    } else if (isEditing && editingId !== null) {
      setPriceList((previous) =>
        previous.map((item) =>
          item.id === editingId
            ? {
                ...item,
                species: formData.species.trim(),
                grade: formData.grade,
                size: formData.size.trim(),
                price,
                discount,
                effectiveDate,
              }
            : item
        )
      );
    } else {
      const newItem: PriceItem = {
        id: Date.now(),
        species: formData.species.trim(),
        grade: formData.grade,
        size: formData.size.trim(),
        price,
        discount,
        effectiveDate,
      };

      setPriceList((previous) => [...previous, newItem]);
    }

    setShowForm(false);
    setFormData(emptyForm);
    setIsEditing(false);
    setEditingId(null);
  };

  const handleEdit = (item: PriceItem) => {
    setFormData({
      species: item.species,
      grade: item.grade,
      size: item.size,
      price: String(item.price),
      discount: String(item.discount),
    });
    setEffectiveDate(item.effectiveDate);
    setEditingId(item.id);
    setIsEditing(true);
    setShowForm(true);
  };

  const handleDelete = (id: number) => {
    if (window.confirm("Are you sure you want to delete this price?")) {
      const item = priceList.find((x) => x.id === id);
      if (!USE_MOCK_API) {
        if (item) void run(() => changePrice(item, "retire"));
        return;
      }
      setPriceList((previous) => previous.filter((item) => item.id !== id));
    }
  };

  const handleNewPriceList = () => {
    if (
      priceList.length > 0 &&
      !window.confirm(
        "Create a new price list? Current prices will be taken out of use."
      )
    ) {
      return;
    }

    if (!USE_MOCK_API) {
      void run(async () => {
        for (const item of priceList) await changePrice(item, "retire");
      });
    } else {
      setPriceList([]);
    }
    setShowForm(false);
    setFormData(emptyForm);
    setIsEditing(false);
    setEditingId(null);
  };

  const cardStyle = {
    padding: "20px 22px",
    border: "1px solid var(--tt-border-default, #EAE4D8)",
    borderRadius: "var(--radius-card, 16px)",
    background: "var(--tt-surface-card, #FFFFFF)",
    boxShadow: "var(--shadow-card, 0 2px 10px rgba(0,0,0,0.04))",
  };

  const primaryButtonStyle = {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    height: 40,
    padding: "0 16px",
    borderRadius: "var(--radius-control, 10px)",
    border: "1px solid transparent",
    background: "var(--tt-green-700, #1E6B47)",
    color: "var(--tt-text-on-primary, #FFFFFF)",
    fontSize: "var(--text-sm, 14px)",
    fontWeight: 700,
    cursor: "pointer",
  };

  return (
    <PageBody>
      <PageHeader
        title={tOr("pricing.title", "Price list details")}
        description={tOr(
          "pricing.description",
          "Set the selling price of each product, with the date the prices take effect.",
        )}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        {error && <Callout tone="crit">{error}</Callout>}

        {/* EFFECTIVE DATE WHITE CARD */}
        <section style={cardStyle}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <label
                  htmlFor="effective-date"
                  style={{
                    fontSize: "var(--text-sm, 14px)",
                    fontWeight: 700,
                    color: "var(--tt-text-secondary, #514A42)",
                  }}
                >
                  Effective Date
                </label>
                <input
                  id="effective-date"
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => handleEffectiveDateChange(e.target.value)}
                  style={{
                    height: 40,
                    padding: "0 12px",
                    borderRadius: "var(--radius-control, 10px)",
                    border: "1px solid var(--tt-border-default, #EAE4D8)",
                    background: "var(--tt-surface-subtle, #FDFBF7)",
                    color: "var(--tt-text-primary, #24201C)",
                    fontSize: "var(--text-sm, 14px)",
                  }}
                />
              </div>

              <p
                style={{
                  margin: "10px 0 0",
                  fontSize: "var(--text-xs, 12px)",
                  color: "var(--tt-text-muted, #8A8175)",
                }}
              >
                {USE_MOCK_API
                  ? "Effective date applies to all prices in this price list."
                  : "New and edited prices take effect from this date, once approved."}
              </p>
            </div>

            <button
              type="button"
              onClick={handleNewPriceList}
              style={primaryButtonStyle}
            >
              + New Price List
            </button>
          </div>
        </section>

        {/* KPI SUMMARY CARDS */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
          }}
        >
          <div style={cardStyle}>
            <div style={{ fontSize: 12, color: "var(--tt-text-muted, #8A8175)" }}>
              Total Price Records
            </div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 800 }}>
              {stats.totalRecords}
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: 12, color: "var(--tt-text-muted, #8A8175)" }}>
              Average Discount
            </div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 800 }}>
              {stats.avgDiscount}
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: 12, color: "var(--tt-text-muted, #8A8175)" }}>
              Active Species
            </div>
            <div style={{ marginTop: 6, fontSize: 18, fontWeight: 800 }}>
              {stats.activeSpecies}
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ fontSize: 12, color: "var(--tt-text-muted, #8A8175)" }}>
              Price BASIS
            </div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 800 }}>
              Per m³
            </div>
          </div>
        </section>

        {/* TIMBER PRICE LIST TABLE */}
        <section style={cardStyle}>
          <PriceListTable
            priceList={priceList}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onOpenExportModal={handleDownloadPdf}
            onStatusChange={(item, action) => void run(() => changePrice(item, action))}
          />

          <div style={{ marginTop: 18 }}>
            <button
              type="button"
              onClick={handleAdd}
              style={primaryButtonStyle}
            >
              + Add New Price
            </button>
          </div>
        </section>
      </div>

      {/* Add / Edit Modal */}
      <PriceListForm
        open={showForm}
        formData={formData}
        setFormData={setFormData}
        onSave={handleSave}
        onCancel={() => {
          setShowForm(false);
          setFormData(emptyForm);
          setIsEditing(false);
          setEditingId(null);
        }}
        isEditing={isEditing}
      />
    </PageBody>
  );
}
