"use client";

import React from "react";

export interface DispatchOrderOption {
  orderNo: string;
  customerName: string;
  deliveryAddress: string;
  customerMobile: string;
  deliveryDate: string;
  status: string;
  vehicle: string;
  driver: string;
}

interface DeliveryDetailsCardProps {
  orders: DispatchOrderOption[];
  selectedOrderNo: string;
  customerName: string;
  deliveryDate: string;
  status: string;
  deliveryAddress: string;
  vehicle: string;
  driver: string;
  customerMobile: string;
  onOrderChange: (orderNo: string) => void;
  onFieldChange: (
    field:
      | "customerName"
      | "deliveryDate"
      | "status"
      | "deliveryAddress"
      | "vehicle"
      | "driver"
      | "customerMobile",
    value: string
  ) => void;
}

export default function DeliveryDetailsCard({
  orders,
  selectedOrderNo,
  customerName,
  deliveryDate,
  status,
  deliveryAddress,
  vehicle,
  driver,
  customerMobile,
  onOrderChange,
  onFieldChange,
}: DeliveryDetailsCardProps) {
  const inputStyle: React.CSSProperties = {
    height: "36px",
    padding: "0 12px",
    borderRadius: "8px",
    border: "1px solid #dcd7cc",
    backgroundColor: "#ffffff",
    color: "#1f2924",
    fontSize: "13px",
  };

  return (
    <section
      style={{
        backgroundColor: "#fbf9f4",
        border: "1px solid #e6e1d6",
        borderRadius: "12px",
        padding: "20px 24px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      <div>
        <h2
          style={{
            margin: 0,
            fontSize: "15px",
            fontWeight: 700,
            color: "#1f2924",
          }}
        >
          Delivery &amp; Dispatch Details
        </h2>

        <div
          style={{
            marginTop: "12px",
            display: "flex",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <label
            style={{
              fontSize: "12px",
              fontWeight: 500,
              color: "#3f4642",
              minWidth: "130px",
            }}
          >
            Select Sales Order
          </label>
          <select aria-label="Select Sales Order"
            value={selectedOrderNo}
            onChange={(e) => onOrderChange(e.target.value)}
            style={{ ...inputStyle, minWidth: "160px", fontWeight: 600 }}
          >
            {orders.map((order) => (
              <option key={order.orderNo} value={order.orderNo}>
                {order.orderNo}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: "14px 36px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <label
            style={{ fontSize: "12px", fontWeight: 500, color: "#3f4642" }}
          >
            Customer Name
          </label>
          <input aria-label="Customer Name"
            type="text"
            value={customerName}
            onChange={(e) => onFieldChange("customerName", e.target.value)}
            style={{ ...inputStyle, width: "260px" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <label
            style={{ fontSize: "12px", fontWeight: 500, color: "#3f4642" }}
          >
            Customer Mobile Number
          </label>
          <input aria-label="Customer Mobile Number"
            type="text"
            value={customerMobile}
            onChange={(e) => onFieldChange("customerMobile", e.target.value)}
            style={{ ...inputStyle, width: "210px" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <label
            style={{ fontSize: "12px", fontWeight: 500, color: "#3f4642" }}
          >
            Delivery Address
          </label>
          <input aria-label="Delivery Address"
            type="text"
            value={deliveryAddress}
            onChange={(e) => onFieldChange("deliveryAddress", e.target.value)}
            style={{ ...inputStyle, width: "260px" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <label
            style={{ fontSize: "12px", fontWeight: 500, color: "#3f4642" }}
          >
            Delivery Date
          </label>
          <input aria-label="Delivery Date"
            type="date"
            value={deliveryDate}
            onChange={(e) => onFieldChange("deliveryDate", e.target.value)}
            style={{ ...inputStyle, width: "210px" }}
          />
        </div>
      </div>

      <div>
        <div
          style={{
            fontSize: "12px",
            fontWeight: 700,
            color: "#1f2924",
            marginBottom: "10px",
          }}
        >
          Delivery &amp; Dispatch Assignment
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "16px",
            alignItems: "end",
          }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                color: "#5c625e",
                marginBottom: "4px",
              }}
            >
              Vehicle
            </label>
            <select aria-label="Vehicle"
              value={vehicle}
              onChange={(e) => onFieldChange("vehicle", e.target.value)}
              style={{ ...inputStyle, width: "100%" }}
            >
              <option value="WP LL-4521">WP LL-4521</option>
              <option value="WP NB-8834">WP NB-8834</option>
              <option value="CP KY-1920">CP KY-1920</option>
            </select>
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                color: "#5c625e",
                marginBottom: "4px",
              }}
            >
              Driver
            </label>
            <select aria-label="Driver"
              value={driver}
              onChange={(e) => onFieldChange("driver", e.target.value)}
              style={{ ...inputStyle, width: "100%" }}
            >
              <option value="Nimal Perera">Nimal Perera</option>
              <option value="Sunil Silva">Sunil Silva</option>
              <option value="Kamal Fernando">Kamal Fernando</option>
            </select>
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "11px",
                color: "#5c625e",
                marginBottom: "4px",
              }}
            >
              Status
            </label>
            <select aria-label="Status"
              value={status}
              onChange={(e) => onFieldChange("status", e.target.value)}
              style={{
                height: "36px",
                padding: "0 12px",
                borderRadius: "8px",
                border: "1px solid #f0dfc8",
                backgroundColor: "#f7efe6",
                color: "#9a5b13",
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              <option value="Planned">Planned</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>
    </section>
  );
}