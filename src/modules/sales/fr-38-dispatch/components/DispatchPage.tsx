"use client";

import React, { useMemo, useState } from "react";

interface DispatchItem {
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

interface SalesOrderData {
  orderNo: string;
  customerId: string;
  deliveryDate: string;
  status: string;
  customerName: string;
  deliveryAddress: string;
  customerMobile: string;
  vehicle: string;
  driver: string;
  items: DispatchItem[];
}

interface ActiveNoteModalData {
  noteNo: string;
  orderNo: string;
  deliveryDate: string;
  status: string;
  customerName: string;
  deliveryAddress: string;
  customerMobile: string;
  vehicle: string;
  driver: string;
  items: DispatchItem[];
}

const PRICE_LIST_PER_PIECE: Record<string, number> = {
  "Teak|A|2×4": 3375,
  "Teak|A|3×4": 5000,
  "Mahogany|B|2×3": 2000,
};

const CUSTOMER_DISCOUNTS: Record<string, Record<string, number>> = {
  "CUS-001": { Teak: 5, Mahogany: 5 },
  "CUS-002": { Teak: 0, Mahogany: 5 },
};

function calculateItemPricing(item: DispatchItem) {
  const grossTotal = item.dispatchQty * item.unitPrice;
  const discountAmount = (grossTotal * item.discountPercent) / 100;
  const netTotal = Math.max(0, grossTotal - discountAmount);
  return { grossTotal, discountAmount, netTotal };
}

function formatLkr(val: number): string {
  return `LKR ${val.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatSlashDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length === 3) {
    return `${parts[2]} / ${parts[1]} / ${parts[0]}`;
  }
  return isoDate || "—";
}

function pdfStr(text: string): string {
  return text
    .replace(/×/g, "x")
    .replace(/—/g, "-")
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

const ORDERS: SalesOrderData[] = [
  {
    orderNo: "SO-2026-0184",
    customerId: "CUS-001",
    deliveryDate: "2026-12-05",
    status: "Planned",
    customerName: "Green Wood Traders",
    deliveryAddress: "No. 48, Main Street, Peliyagoda, Gampaha",
    customerMobile: "+94 77 412 8890",
    vehicle: "WP LL-4521",
    driver: "Nimal Perera",
    items: [
      {
        id: "so-0184-1",
        species: "Teak",
        grade: "A",
        size: "2×4",
        lotRef: "LOT-TK-016",
        orderQty: 40,
        reservedQty: 40,
        dispatchQty: 40,
        unitPrice: PRICE_LIST_PER_PIECE["Teak|A|2×4"] ?? 3375,
        discountPercent: CUSTOMER_DISCOUNTS["CUS-001"]?.Teak ?? 5,
      },
      {
        id: "so-0184-2",
        species: "Mahogany",
        grade: "B",
        size: "2×3",
        lotRef: "LOT-MH-009",
        orderQty: 30,
        reservedQty: 30,
        dispatchQty: 30,
        unitPrice: PRICE_LIST_PER_PIECE["Mahogany|B|2×3"] ?? 2000,
        discountPercent: CUSTOMER_DISCOUNTS["CUS-001"]?.Mahogany ?? 5,
      },
    ],
  },
  {
    orderNo: "SO-0037",
    customerId: "CUS-002",
    deliveryDate: "2026-11-17",
    status: "Planned",
    customerName: "Perera Timber Traders",
    deliveryAddress: "42, Main Street, Colombo",
    customerMobile: "077 123 4567",
    vehicle: "WP LL-4521",
    driver: "Nimal Perera",
    items: [
      {
        id: "so-0037-1",
        species: "Teak",
        grade: "A",
        size: "2×4",
        lotRef: "LOT-TK-016",
        orderQty: 40,
        reservedQty: 40,
        dispatchQty: 40,
        unitPrice: PRICE_LIST_PER_PIECE["Teak|A|2×4"] ?? 3375,
        discountPercent: CUSTOMER_DISCOUNTS["CUS-002"]?.Teak ?? 0,
      },
      {
        id: "so-0037-2",
        species: "Mahogany",
        grade: "B",
        size: "2×3",
        lotRef: "LOT-MH-009",
        orderQty: 30,
        reservedQty: 30,
        dispatchQty: 30,
        unitPrice: PRICE_LIST_PER_PIECE["Mahogany|B|2×3"] ?? 2000,
        discountPercent: CUSTOMER_DISCOUNTS["CUS-002"]?.Mahogany ?? 5,
      },
    ],
  },
];

function createStyledDispatchPdf(data: ActiveNoteModalData): Blob {
  const yTop = (topOffset: number) => (842 - topOffset).toFixed(1);
  const ops: string[] = [];

  const drawText = (
    text: string,
    x: number,
    topY: number,
    size: number,
    bold = false,
    rgb: [number, number, number] = [0.12, 0.16, 0.14]
  ) => {
    const font = bold ? "/F2" : "/F1";
    ops.push(
      "BT",
      `${rgb[0]} ${rgb[1]} ${rgb[2]} rg`,
      `${font} ${size} Tf`,
      `${x.toFixed(1)} ${yTop(topY)} Td`,
      `(${pdfStr(text)}) Tj`,
      "ET"
    );
  };

  const drawRightText = (
    text: string,
    rightX: number,
    topY: number,
    size: number,
    bold = false,
    rgb: [number, number, number] = [0.12, 0.16, 0.14]
  ) => {
    const clean = pdfStr(text);
    const approxWidth = clean.length * size * (bold ? 0.52 : 0.47);
    drawText(text, Math.max(40, rightX - approxWidth), topY, size, bold, rgb);
  };

  const drawLine = (
    x1: number,
    topY1: number,
    x2: number,
    topY2: number,
    width = 0.75,
    rgb: [number, number, number] = [0.85, 0.83, 0.78]
  ) => {
    ops.push(
      `${rgb[0]} ${rgb[1]} ${rgb[2]} RG`,
      `${width} w`,
      `${x1.toFixed(1)} ${yTop(topY1)} m ${x2.toFixed(1)} ${yTop(topY2)} l S`
    );
  };

  const drawRect = (
    x: number,
    topY: number,
    w: number,
    h: number,
    fillRgb?: [number, number, number],
    strokeRgb?: [number, number, number],
    strokeWidth = 0.75
  ) => {
    const pyBottom = yTop(topY + h);
    if (fillRgb && strokeRgb) {
      ops.push(
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`,
        `${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG`,
        `${strokeWidth} w`,
        `${x.toFixed(1)} ${pyBottom} ${w.toFixed(1)} ${h.toFixed(1)} re B`
      );
    } else if (fillRgb) {
      ops.push(
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`,
        `${x.toFixed(1)} ${pyBottom} ${w.toFixed(1)} ${h.toFixed(1)} re f`
      );
    } else if (strokeRgb) {
      ops.push(
        `${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG`,
        `${strokeWidth} w`,
        `${x.toFixed(1)} ${pyBottom} ${w.toFixed(1)} ${h.toFixed(1)} re S`
      );
    }
  };

  const left = 40;
  const right = 555;
  const width = right - left;

  // Header
  drawText("DELIVERY & DISPATCH NOTE", left, 54, 15, true, [0.09, 0.13, 0.11]);
  drawText(data.noteNo, left, 75, 11.5, true, [0.12, 0.16, 0.14]);
  drawRightText("Delivery copy", right, 56, 10, false, [0.43, 0.45, 0.44]);
  drawLine(left, 90, right, 90, 0.8);

  // Meta Row
  const col1 = left;
  const col2 = left + 175;
  const col3 = left + 350;

  drawText("SALES ORDER", col1, 108, 8, true, [0.43, 0.45, 0.44]);
  drawText(data.orderNo, col1, 123, 10.5, true);

  drawText("DELIVERY DATE", col2, 108, 8, true, [0.43, 0.45, 0.44]);
  drawText(formatSlashDate(data.deliveryDate), col2, 123, 10.5, true);

  drawText("STATUS", col3, 108, 8, true, [0.43, 0.45, 0.44]);
  drawText(data.status, col3, 123, 10.5, true);
  drawLine(left, 140, right, 140, 0.8);

  // Deliver To & Vehicle / Driver
  drawText("DELIVER TO", left, 160, 8, true, [0.43, 0.45, 0.44]);
  drawText(data.customerName, left, 176, 11, true);
  drawText(data.deliveryAddress, left, 192, 9.5, false, [0.25, 0.28, 0.26]);
  drawText(
    `Mobile: ${data.customerMobile}`,
    left,
    207,
    9.5,
    false,
    [0.25, 0.28, 0.26]
  );

  drawText("VEHICLE", col3, 160, 8, true, [0.43, 0.45, 0.44]);
  drawText(data.vehicle, col3, 175, 10, true);

  drawText("DRIVER", col3, 194, 8, true, [0.43, 0.45, 0.44]);
  drawText(data.driver, col3, 209, 10, true);

  // Dispatched Items Table
  drawText("DISPATCHED ITEMS", left, 236, 8.5, true, [0.25, 0.28, 0.26]);

  const tableTop = 247;
  const headerH = 24;
  const rowH = 25;

  drawRect(
    left,
    tableTop,
    width,
    headerH,
    [0.95, 0.94, 0.92],
    [0.82, 0.8, 0.75],
    0.75
  );

  const cNo = left + 8;
  const cSpecies = left + 34;
  const cGrade = left + 112;
  const cSize = left + 154;
  const cUnit = left + 202;
  const cDisc = left + 286;
  const cFinal = left + 344;
  const cQtyRight = right - 8;

  drawText("No.", cNo, tableTop + 16, 8.5, true);
  drawText("Species", cSpecies, tableTop + 16, 8.5, true);
  drawText("Grade", cGrade, tableTop + 16, 8.5, true);
  drawText("Size", cSize, tableTop + 16, 8.5, true);
  drawText("Unit Price", cUnit, tableTop + 16, 8.5, true);
  drawText("Disc.", cDisc, tableTop + 16, 8.5, true);
  drawText("Final Price", cFinal, tableTop + 16, 8.5, true);
  drawRightText("Qty (pcs)", cQtyRight, tableTop + 16, 8.5, true);

  let y = tableTop + headerH;
  let totalPieces = 0;
  let grandTotal = 0;

  data.items.forEach((item, idx) => {
    const { netTotal } = calculateItemPricing(item);
    totalPieces += item.dispatchQty;
    grandTotal += netTotal;

    drawRect(left, y, width, rowH, [1, 1, 1], [0.88, 0.86, 0.82], 0.6);
    drawText(String(idx + 1), cNo, y + 16, 8.5, false, [0.43, 0.45, 0.44]);
    drawText(item.species, cSpecies, y + 16, 8.5, true);
    drawText(item.grade, cGrade, y + 16, 8.5, false);
    drawText(item.size, cSize, y + 16, 8.5, false);
    drawText(formatLkr(item.unitPrice), cUnit, y + 16, 8.5, false);
    drawText(`${item.discountPercent}%`, cDisc, y + 16, 8.5, false);
    drawText(formatLkr(netTotal), cFinal, y + 16, 8.5, true);
    drawRightText(String(item.dispatchQty), cQtyRight, y + 16, 8.5, true);
    y += rowH;
  });

  // Summary Row
  const summaryTop = y + 12;
  drawText(
    `${data.items.length} line items  |  Total dispatched: ${totalPieces} pieces`,
    left,
    summaryTop,
    9.5,
    false,
    [0.43, 0.45, 0.44]
  );
  drawRightText(
    `Net Total: ${formatLkr(grandTotal)}`,
    right,
    summaryTop,
    10,
    true,
    [0.09, 0.31, 0.22]
  );

  // Handover Confirmation (3 signatures horizontal)
  const handoverTop = summaryTop + 32;
  drawLine(left, handoverTop - 12, right, handoverTop - 12, 0.7);
  drawText(
    "HANDOVER CONFIRMATION",
    left,
    handoverTop,
    8.5,
    true,
    [0.43, 0.45, 0.44]
  );

  const sigLabels = ["Prepared by", "Driver signature", "Received by"];
  const colGap = 24;
  const sigColWidth = (width - colGap * 2) / 3;
  const sigLineY = handoverTop + 32;
  const dateLineY = handoverTop + 62;

  sigLabels.forEach((label, idx) => {
    const colX = left + idx * (sigColWidth + colGap);
    drawLine(colX, sigLineY, colX + sigColWidth, sigLineY, 0.75, [0.52, 0.55, 0.53]);
    drawText(label, colX, sigLineY + 12, 9.5, false, [0.25, 0.28, 0.26]);

    drawText("Date:", colX, dateLineY - 4, 9.5, false, [0.25, 0.28, 0.26]);
    drawLine(colX + 28, dateLineY, colX + sigColWidth, dateLineY, 0.75, [0.52, 0.55, 0.53]);
  });

  // Footer
  const footerY = 796;
  drawLine(left, footerY - 12, right, footerY - 12, 0.6, [0.88, 0.86, 0.82]);
  drawText(
    `${data.noteNo} | Sales Order ${data.orderNo}`,
    left,
    footerY,
    8.5,
    false,
    [0.52, 0.55, 0.53]
  );
  drawRightText("Page 1 of 1", right, footerY, 8.5, false, [0.52, 0.55, 0.53]);

  const stream = ops.join("\n");
  const objs = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj",
    `6 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

export default function DispatchPage() {
  const initial = ORDERS[0];

  const [selectedOrderNo, setSelectedOrderNo] = useState(initial.orderNo);
  const [customerName, setCustomerName] = useState(initial.customerName);
  const [deliveryAddress, setDeliveryAddress] = useState(
    initial.deliveryAddress
  );
  const [customerMobile, setCustomerMobile] = useState(initial.customerMobile);
  const [deliveryDate, setDeliveryDate] = useState(initial.deliveryDate);
  const [status, setStatus] = useState(initial.status);
  const [vehicle, setVehicle] = useState(initial.vehicle);
  const [driver, setDriver] = useState(initial.driver);
  const [items, setItems] = useState<DispatchItem[]>(initial.items);
  const [modalNote, setModalNote] = useState<ActiveNoteModalData | null>(null);
  const [message, setMessage] = useState("");

  const handleSelectOrder = (orderNo: string) => {
    setSelectedOrderNo(orderNo);
    setModalNote(null);
    setMessage("");
    const found = ORDERS.find((o) => o.orderNo === orderNo);
    if (found) {
      setCustomerName(found.customerName);
      setDeliveryAddress(found.deliveryAddress);
      setCustomerMobile(found.customerMobile);
      setDeliveryDate(found.deliveryDate);
      setStatus(found.status);
      setVehicle(found.vehicle);
      setDriver(found.driver);
      setItems(found.items.map((i) => ({ ...i })));
    }
  };

  const handleQtyChange = (id: string, qty: number) => {
    setMessage("");
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              dispatchQty: Math.max(0, Math.min(qty, item.reservedQty)),
            }
          : item
      )
    );
  };

  const handleRemoveItem = (id: string) => {
    setMessage("");
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const totalDispatched = useMemo(
    () => items.reduce((sum, item) => sum + item.dispatchQty, 0),
    [items]
  );

  const grandTotal = useMemo(
    () => items.reduce((sum, item) => sum + calculateItemPricing(item).netTotal, 0),
    [items]
  );

  const buildNoteData = (): ActiveNoteModalData => {
    const clean = selectedOrderNo.trim() || "SO-2026-0184";
    const noteNo =
      clean === "SO-0037"
        ? "DN-2026-0037"
        : `DN-2026-${clean.replace(/[^A-Za-z0-9]/g, "")}`;

    return {
      noteNo,
      orderNo: clean,
      deliveryDate,
      status,
      customerName,
      deliveryAddress,
      customerMobile,
      vehicle,
      driver,
      items: items.map((i) => ({ ...i })),
    };
  };

  const handleOpenNoteInModal = () => {
    const data = buildNoteData();
    setModalNote(data);
    setMessage(`Delivery & Dispatch Note ${data.noteNo} opened.`);
  };

  const handleDownloadPdfFile = (data: ActiveNoteModalData) => {
    if (typeof window !== "undefined") {
      const blob = createStyledDispatchPdf(data);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data.noteNo}-${data.orderNo}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    setMessage(`Delivery & Dispatch Note ${data.noteNo} downloaded as PDF.`);
  };

  const cardStyle: React.CSSProperties = {
    backgroundColor: "#fbf9f4",
    border: "1px solid #e6e1d6",
    borderRadius: "12px",
    padding: "20px 24px",
  };

  const controlStyle: React.CSSProperties = {
    height: "36px",
    padding: "0 12px",
    borderRadius: "8px",
    border: "1px solid #dcd7cc",
    backgroundColor: "#ffffff",
    color: "#1f2924",
    fontSize: "13px",
  };

  const btnStyle: React.CSSProperties = {
    height: "34px",
    padding: "0 14px",
    borderRadius: "8px",
    border: "1px solid #dcd7cc",
    backgroundColor: "#ffffff",
    color: "#3f4642",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        color: "#1f2924",
      }}
    >
      {/* Top Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: "16px",
            fontWeight: 700,
            letterSpacing: "0.03em",
            textTransform: "uppercase",
          }}
        >
          DELIVERY &amp; DISPATCH
        </h1>
        <span style={{ fontSize: "12px", color: "#5c625e" }}>
          Order: <strong>{selectedOrderNo}</strong> • Total dispatched:{" "}
          <strong>{totalDispatched} pieces</strong> • Net Total:{" "}
          <strong style={{ color: "#184e37" }}>{formatLkr(grandTotal)}</strong>
        </span>
      </div>

      {/* Delivery & Dispatch Details Card */}
      <section style={cardStyle}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
            paddingBottom: "14px",
            borderBottom: "1px solid #e6e1d6",
          }}
        >
          <div>
            <div style={{ fontSize: "15px", fontWeight: 700 }}>
              Delivery &amp; Dispatch Details
            </div>
            <div
              style={{ fontSize: "12px", color: "#6d736f", marginTop: "2px" }}
            >
              Select a sales order and confirm delivery, vehicle, and driver
              details
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <label style={{ fontSize: "12px", fontWeight: 600 }}>
              Sales Order
            </label>
            <select aria-label="Sales Order"
              value={selectedOrderNo}
              onChange={(e) => handleSelectOrder(e.target.value)}
              style={{ ...controlStyle, fontWeight: 700, minWidth: "150px" }}
            >
              {ORDERS.map((o) => (
                <option key={o.orderNo} value={o.orderNo}>
                  {o.orderNo}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "14px 20px",
            marginTop: "16px",
          }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                fontWeight: 600,
                color: "#5c625e",
                marginBottom: "5px",
              }}
            >
              Deliver To (Customer Name)
            </label>
            <input aria-label="Deliver To (Customer Name)"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              style={{ ...controlStyle, width: "100%" }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                fontWeight: 600,
                color: "#5c625e",
                marginBottom: "5px",
              }}
            >
              Delivery Date
            </label>
            <input aria-label="Delivery Date"
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              style={{ ...controlStyle, width: "100%" }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                fontWeight: 600,
                color: "#5c625e",
                marginBottom: "5px",
              }}
            >
              Status
            </label>
            <select aria-label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              style={{ ...controlStyle, width: "100%", fontWeight: 600 }}
            >
              <option value="Planned">Planned</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Delivered">Delivered</option>
            </select>
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                fontWeight: 600,
                color: "#5c625e",
                marginBottom: "5px",
              }}
            >
              Delivery Address
            </label>
            <input aria-label="Delivery Address"
              type="text"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              style={{ ...controlStyle, width: "100%" }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                fontWeight: 600,
                color: "#5c625e",
                marginBottom: "5px",
              }}
            >
              Mobile
            </label>
            <input aria-label="Mobile"
              type="text"
              value={customerMobile}
              onChange={(e) => setCustomerMobile(e.target.value)}
              style={{ ...controlStyle, width: "100%" }}
            />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "12px",
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#5c625e",
                  marginBottom: "5px",
                }}
              >
                Vehicle
              </label>
              <input aria-label="Vehicle"
                type="text"
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                style={{ ...controlStyle, width: "100%" }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#5c625e",
                  marginBottom: "5px",
                }}
              >
                Driver
              </label>
              <input aria-label="Driver"
                type="text"
                value={driver}
                onChange={(e) => setDriver(e.target.value)}
                style={{ ...controlStyle, width: "100%" }}
              />
            </div>
          </div>
        </div>

        {/* Order Summary Hub */}
        <div
          style={{
            marginTop: "16px",
            padding: "14px 16px",
            borderRadius: "10px",
            backgroundColor: "#ffffff",
            border: "1px solid #e6e1d6",
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "12px 20px",
            fontSize: "12px",
          }}
        >
          <div>
            <span
              style={{
                fontSize: "10px",
                fontWeight: 700,
                color: "#6d736f",
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              SALES ORDER
            </span>
            <div style={{ fontWeight: 700, marginTop: "2px" }}>
              {selectedOrderNo}
            </div>
          </div>

          <div>
            <span
              style={{
                fontSize: "10px",
                fontWeight: 700,
                color: "#6d736f",
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              DELIVERY DATE
            </span>
            <div style={{ fontWeight: 600, marginTop: "2px" }}>
              {formatSlashDate(deliveryDate)}
            </div>
          </div>

          <div>
            <span
              style={{
                fontSize: "10px",
                fontWeight: 700,
                color: "#6d736f",
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              STATUS
            </span>
            <div style={{ fontWeight: 600, marginTop: "2px" }}>{status}</div>
          </div>

          <div>
            <span
              style={{
                fontSize: "10px",
                fontWeight: 700,
                color: "#6d736f",
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              NET DISPATCH TOTAL
            </span>
            <div
              style={{ fontWeight: 700, marginTop: "2px", color: "#184e37" }}
            >
              {formatLkr(grandTotal)}
            </div>
          </div>
        </div>
      </section>

      {/* Previous Delivery & Dispatch Items Table */}
      <section style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 24px",
          }}
        >
          <div style={{ fontSize: "15px", fontWeight: 700 }}>
            Delivery &amp; Dispatch Items
          </div>
          <div style={{ fontSize: "12px", color: "#5c625e" }}>
            Showing {items.length} records • Total dispatched:{" "}
            <strong>{totalDispatched} pieces</strong>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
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
                <th style={{ padding: "10px 12px" }}>Dispatch Qty</th>
                <th
                  style={{
                    padding: "10px 24px 10px 12px",
                    textAlign: "right",
                  }}
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const { netTotal } = calculateItemPricing(item);
                return (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: "1px solid #ece7dc",
                      color: "#1f2924",
                    }}
                  >
                    <td
                      style={{
                        padding: "12px 8px 12px 24px",
                        color: "#6d736f",
                      }}
                    >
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
                        onChange={(e) =>
                          handleQtyChange(item.id, Number(e.target.value) || 0)
                        }
                        style={{
                          ...controlStyle,
                          width: "70px",
                          height: "32px",
                          padding: "0 8px",
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "12px 24px 12px 12px",
                        textAlign: "right",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        style={{
                          ...btnStyle,
                          height: "28px",
                          padding: "0 10px",
                        }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Action Bar */}
      <section
        style={{
          ...cardStyle,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div style={{ fontSize: "12px", color: "#5c625e" }}>
          {message ||
            `Order: ${selectedOrderNo} • Deliver to: ${customerName} • Vehicle: ${vehicle} (${driver})`}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <button
            type="button"
            onClick={() => handleSelectOrder(initial.orderNo)}
            style={btnStyle}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              setMessage(
                `Delivery & Dispatch details saved for ${selectedOrderNo}.`
              )
            }
            style={btnStyle}
          >
            Save
          </button>
          <button
            type="button"
            onClick={handleOpenNoteInModal}
            style={{
              ...btnStyle,
              backgroundColor: "#184e37",
              borderColor: "#184e37",
              color: "#ffffff",
              fontWeight: 700,
            }}
          >
            PDF
          </button>
        </div>
      </section>

      {/* Modal Popup when PDF button is clicked */}
      {modalNote && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            backgroundColor: "rgba(16, 24, 20, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            overflowY: "auto",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "780px",
              maxHeight: "90vh",
              overflowY: "auto",
              backgroundColor: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #ded9cd",
              padding: "28px 32px",
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)",
            }}
          >
            {/* Modal Top Bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                paddingBottom: "12px",
                borderBottom: "1px solid #ece7dc",
              }}
            >
              <span
                style={{ fontSize: "12px", fontWeight: 600, color: "#5c625e" }}
              >
                Dispatch Note Preview ({modalNote.noteNo})
              </span>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => handleDownloadPdfFile(modalNote)}
                  style={{
                    ...btnStyle,
                    backgroundColor: "#184e37",
                    borderColor: "#184e37",
                    color: "#ffffff",
                    fontWeight: 700,
                  }}
                >
                  ↓ Download
                </button>
                <button
                  type="button"
                  onClick={() => setModalNote(null)}
                  style={btnStyle}
                >
                  Close
                </button>
              </div>
            </div>

            {/* Document Header */}
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                paddingBottom: "14px",
                borderBottom: "1px solid #ded9cd",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "17px",
                    fontWeight: 700,
                    letterSpacing: "0.02em",
                    textTransform: "uppercase",
                    color: "#151d19",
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
                  {modalNote.noteNo}
                </div>
              </div>
              <div style={{ fontSize: "12px", color: "#6d736f" }}>
                Delivery copy
              </div>
            </div>

            {/* Meta Grid */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "12px 24px",
                paddingBottom: "14px",
                borderBottom: "1px solid #ded9cd",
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
                  }}
                >
                  {modalNote.orderNo}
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
                  }}
                >
                  {formatSlashDate(modalNote.deliveryDate)}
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
                  }}
                >
                  {modalNote.status}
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
                <div style={{ fontSize: "13px", fontWeight: 700 }}>
                  {modalNote.customerName}
                </div>
                <div style={{ fontSize: "12px", color: "#3f4642" }}>
                  {modalNote.deliveryAddress}
                </div>
                <div style={{ fontSize: "12px", color: "#3f4642" }}>
                  Mobile: {modalNote.customerMobile}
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
                    }}
                  >
                    {modalNote.vehicle}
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
                    }}
                  >
                    {modalNote.driver}
                  </div>
                </div>
              </div>
            </div>

            {/* Dispatched Items Table in Note */}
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
                      Size
                    </th>
                    <th
                      style={{
                        padding: "8px 10px",
                        borderBottom: "1px solid #d8d3c8",
                      }}
                    >
                      Unit Price
                    </th>
                    <th
                      style={{
                        padding: "8px 10px",
                        borderBottom: "1px solid #d8d3c8",
                      }}
                    >
                      Discount
                    </th>
                    <th
                      style={{
                        padding: "8px 10px",
                        borderBottom: "1px solid #d8d3c8",
                      }}
                    >
                      Final Price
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
                  {modalNote.items.map((item, idx) => {
                    const { netTotal } = calculateItemPricing(item);
                    return (
                      <tr
                        key={item.id}
                        style={{ borderBottom: "1px solid #e5e0d5" }}
                      >
                        <td style={{ padding: "8px 10px", color: "#5c625e" }}>
                          {idx + 1}
                        </td>
                        <td style={{ padding: "8px 10px", fontWeight: 600 }}>
                          {item.species}
                        </td>
                        <td style={{ padding: "8px 10px" }}>{item.grade}</td>
                        <td style={{ padding: "8px 10px" }}>{item.size}</td>
                        <td style={{ padding: "8px 10px" }}>
                          {formatLkr(item.unitPrice)}
                        </td>
                        <td style={{ padding: "8px 10px" }}>
                          {item.discountPercent}% OFF
                        </td>
                        <td style={{ padding: "8px 10px", fontWeight: 600 }}>
                          {formatLkr(netTotal)}
                        </td>
                        <td style={{ padding: "8px 10px", textAlign: "right" }}>
                          {item.dispatchQty}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div
                style={{
                  marginTop: "8px",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "11px",
                  color: "#5c625e",
                }}
              >
                <span>
                  {modalNote.items.length} line items • Total dispatched:{" "}
                  <strong>
                    {modalNote.items.reduce((s, i) => s + i.dispatchQty, 0)}{" "}
                    pieces
                  </strong>
                </span>
                <span style={{ fontWeight: 700, color: "#184e37" }}>
                  Net Total:{" "}
                  {formatLkr(
                    modalNote.items.reduce(
                      (s, i) => s + calculateItemPricing(i).netTotal,
                      0
                    )
                  )}
                </span>
              </div>
            </div>

            {/* Handover Confirmation (3 signatures horizontal) */}
            <div
              style={{
                paddingTop: "14px",
                borderTop: "1px solid #ded9cd",
                display: "flex",
                flexDirection: "column",
                gap: "18px",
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
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: "24px",
                  fontSize: "11px",
                  color: "#3f4642",
                }}
              >
                <div>
                  <div
                    style={{
                      borderBottom: "1px solid #8a908c",
                      height: "24px",
                    }}
                  />
                  <div style={{ marginTop: "4px" }}>Prepared by</div>
                  <div
                    style={{
                      borderBottom: "1px solid #8a908c",
                      paddingBottom: "4px",
                      marginTop: "14px",
                    }}
                  >
                    Date:
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      borderBottom: "1px solid #8a908c",
                      height: "24px",
                    }}
                  />
                  <div style={{ marginTop: "4px" }}>Driver signature</div>
                  <div
                    style={{
                      borderBottom: "1px solid #8a908c",
                      paddingBottom: "4px",
                      marginTop: "14px",
                    }}
                  >
                    Date:
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      borderBottom: "1px solid #8a908c",
                      height: "24px",
                    }}
                  />
                  <div style={{ marginTop: "4px" }}>Received by</div>
                  <div
                    style={{
                      borderBottom: "1px solid #8a908c",
                      paddingBottom: "4px",
                      marginTop: "14px",
                    }}
                  >
                    Date:
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div
              style={{
                paddingTop: "10px",
                borderTop: "1px solid #ece7dc",
                display: "flex",
                justifyContent: "space-between",
                fontSize: "10px",
                color: "#8a908c",
              }}
            >
              <span>
                {modalNote.noteNo} | Sales Order {modalNote.orderNo}
              </span>
              <span>Page 1 of 1</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}