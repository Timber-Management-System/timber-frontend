"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button, buttonClassName } from "@/shared/components/ui/Button";
import { SelectField, type SelectOption } from "@/shared/components/ui/SelectField";
import { TextField } from "@/shared/components/ui/TextField";
import { StatCard } from "@/shared/components/ui/StatCard";

import "./CustomerListView.css";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const CUSTOMERS_API = `${API_BASE}/api/customers`;

export interface CustomerRecord {
  id?: string | number;
  customerId?: string | number;
  customerCode?: string;
  code?: string;
  name?: string;
  customerName?: string;
  type?: string;
  customerType?: string;
  phone?: string;
  contactNumber?: string;
  creditLimit?: number | string;
  status?: string;
}

interface NormalizedCustomer {
  _rawId: string | number;
  _code: string;
  _name: string;
  _type: string;
  _phone: string;
  _creditLimit: number;
  _status: "Active" | "Inactive";
}

const CUSTOMER_TYPE_FILTER_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Customer Type: All types" },
  { value: "Contractor", label: "Contractor" },
  { value: "Wholesaler", label: "Wholesaler" },
  { value: "Manufacturer", label: "Manufacturer" },
  { value: "Retailer", label: "Retailer" },
];

const STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "ALL", label: "Status: All statuses" },
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
];

const MOCK_CUSTOMERS: CustomerRecord[] = [
  {
    id: 1,
    customerCode: "CUS-001",
    name: "Evergreen Builders",
    type: "Contractor",
    phone: "(503) 555-0101",
    creditLimit: 50000,
    status: "Active",
  },
  {
    id: 2,
    customerCode: "CUS-002",
    name: "Oakwood Timber Co.",
    type: "Wholesaler",
    phone: "(503) 555-0102",
    creditLimit: 100000,
    status: "Active",
  },
  {
    id: 3,
    customerCode: "CUS-003",
    name: "Northstar Furniture",
    type: "Manufacturer",
    phone: "(503) 555-0103",
    creditLimit: 75000,
    status: "Active",
  },
  {
    id: 4,
    customerCode: "CUS-004",
    name: "Cedar Creek Supplies",
    type: "Retailer",
    phone: "(503) 555-0104",
    creditLimit: 0,
    status: "Active",
  },
  {
    id: 5,
    customerCode: "CUS-005",
    name: "Pinecrest Construction",
    type: "Contractor",
    phone: "(503) 555-0105",
    creditLimit: 35000,
    status: "Active",
  },
  {
    id: 6,
    customerCode: "CUS-006",
    name: "Valley Woodworks",
    type: "Manufacturer",
    phone: "(503) 555-0106",
    creditLimit: 25000,
    status: "Inactive",
  },
  {
    id: 7,
    customerCode: "CUS-007",
    name: "Summit Building Materials",
    type: "Wholesaler",
    phone: "(503) 555-0107",
    creditLimit: 80000,
    status: "Active",
  },
  {
    id: 8,
    customerCode: "CUS-008",
    name: "Greenline Interiors",
    type: "Retailer",
    phone: "(503) 555-0108",
    creditLimit: 0,
    status: "Active",
  },
];

const VISIBLE_ROW_LIMIT = 6;

function buildCustomerDetailsHref(
  basePath: string,
  customerId: string | number
): string {
  const normalizedBase = basePath.endsWith("/")
    ? basePath.slice(0, -1)
    : basePath;
  return `${normalizedBase}/${encodeURIComponent(String(customerId))}`;
}

export function CustomerListView({
  basePath = "/customers",
}: {
  basePath?: string;
}) {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");

  useEffect(() => {
    let active = true;

    const load = async (): Promise<CustomerRecord[]> => {
      try {
        const res = await fetch(CUSTOMERS_API, { cache: "no-store" });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data: unknown = await res.json();

        return Array.isArray(data) ? (data as CustomerRecord[]) : [];
      } catch {
        return MOCK_CUSTOMERS;
      }
    };

    void load().then((list) => {
      if (!active) return;

      setCustomers(list);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const normalizedCustomers = useMemo<NormalizedCustomer[]>(() => {
    return customers.map((c, index) => {
      const fallbackCode = `CUS-${String(index + 1).padStart(3, "0")}`;
      const idVal = c.id ?? c.customerId ?? fallbackCode;

      const codeVal =
        c.customerCode ||
        c.code ||
        (typeof idVal === "string" && idVal.startsWith("CUS-")
          ? idVal
          : fallbackCode);

      const statusText = (c.status || "Active").toLowerCase();

      return {
        _rawId: c.id ?? c.customerId ?? index + 1,
        _code: codeVal,
        _name: c.name || c.customerName || "Unnamed Customer",
        _type: c.type || c.customerType || "Retailer",
        _phone: c.phone || c.contactNumber || "-",
        _creditLimit: Number(c.creditLimit ?? 0),
        _status: statusText === "inactive" ? "Inactive" : "Active",
      };
    });
  }, [customers]);

  const stats = useMemo(() => {
    const total = normalizedCustomers.length;

    const active = normalizedCustomers.filter(
      (c) => c._status === "Active"
    ).length;

    const credit = normalizedCustomers.filter(
      (c) => c._creditLimit > 0
    ).length;

    return { total, active, credit };
  }, [normalizedCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return normalizedCustomers.filter((c) => {
      const matchesSearch =
        !q ||
        String(c._code).toLowerCase().includes(q) ||
        String(c._name).toLowerCase().includes(q) ||
        String(c._phone).toLowerCase().includes(q);

      const matchesType =
        selectedType === "ALL" ||
        String(c._type).toLowerCase() === selectedType.toLowerCase();

      const matchesStatus =
        selectedStatus === "ALL" ||
        String(c._status).toLowerCase() === selectedStatus.toLowerCase();

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [normalizedCustomers, searchQuery, selectedType, selectedStatus]);

  const visibleCount = Math.min(
    filteredCustomers.length,
    VISIBLE_ROW_LIMIT
  );

  const formatCredit = (amount: number) => {
    if (!amount || Number(amount) <= 0) return "-";

    return `$${Number(amount).toLocaleString()}`;
  };

  const handleExportDoc = () => {
    const rows = [
      [
        "Customer ID",
        "Customer Name",
        "Type",
        "Phone",
        "Credit Limit",
        "Status",
      ],
      ...filteredCustomers.map((c) => [
        c._code,
        c._name,
        c._type,
        c._phone,
        c._creditLimit > 0 ? c._creditLimit : "-",
        c._status,
      ]),
    ];

    const csvContent = rows
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = "customer-list.csv";
    a.click();

    URL.revokeObjectURL(url);
  };

  return (
    <section className="customer-page">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">Customer List</h1>
          <p className="page-subtitle">
            Manage customer details, account status, and credit limits.
          </p>
        </div>

        <div className="header-actions">
          <Button type="button" variant="secondary" onClick={handleExportDoc}>
            Export Doc
          </Button>

          <Link
            href={`${basePath}/new`}
            className={buttonClassName({ variant: "primary" })}
          >
            <span>+</span>
            <span>Add Customer</span>
          </Link>
        </div>
      </div>

      {/* Customer Summary Cards */}
      <div className="kpi-grid">
        <StatCard
          title="Total Customers"
          value={stats.total}
          icon={<span aria-hidden="true">#</span>}
          subtitle="All registered customers"
          tone="neutral"
        />

        <StatCard
          title="Active Customers"
          value={stats.active}
          icon={<span aria-hidden="true">✓</span>}
          subtitle="Currently active accounts"
          tone="success"
        />

        <StatCard
          title="Credit Customers"
          value={stats.credit}
          icon={<span aria-hidden="true">¤</span>}
          subtitle="Customers with credit terms"
          tone="info"
        />
      </div>

      <div className="filter-card">
        <TextField
          label="Search"
          type="text"
          icon="search"
          placeholder="Search by customer name, ID, or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <SelectField
          label="Customer Type"
          options={CUSTOMER_TYPE_FILTER_OPTIONS}
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
        />

        <SelectField
          label="Status"
          options={STATUS_FILTER_OPTIONS}
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
        />
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Customer ID</th>
              <th>Customer Name</th>
              <th>Type</th>
              <th>Phone</th>
              <th>Credit Limit</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="empty-cell">
                  Loading customers...
                </td>
              </tr>
            ) : filteredCustomers.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty-cell">
                  No customers found.
                </td>
              </tr>
            ) : (
              filteredCustomers.map((customer) => {
                const detailHref = buildCustomerDetailsHref(
                  basePath,
                  customer._rawId
                );

                return (
                  <tr key={customer._rawId}>
                    <td className="code-cell">{customer._code}</td>
                    <td className="name-cell">{customer._name}</td>
                    <td>{customer._type}</td>
                    <td>{customer._phone}</td>
                    <td>{formatCredit(customer._creditLimit)}</td>

                    <td>
                      <Badge
                        tone={
                          customer._status === "Active" ? "ok" : "crit"
                        }
                      >
                        {customer._status}
                      </Badge>
                    </td>

                    <td>
                      <Link
                        href={detailHref}
                        aria-label={`View ${customer._name} details`}
                        className="row-link"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <div className="table-footer">
          Showing {visibleCount === 0 ? 0 : 1}-{visibleCount} of{" "}
          {filteredCustomers.length} customers
        </div>
      </div>
    </section>
  );
}
