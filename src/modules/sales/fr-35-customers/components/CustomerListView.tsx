'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';

import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { SelectField, type SelectOption } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';

import { useCustomerList } from '../hooks/useCustomers';
import './CustomerListView.css';

const CUSTOMER_TYPE_FILTER_OPTIONS: SelectOption[] = [
  { value: 'ALL', label: 'Customer Type: All types' },
  { value: 'Contractor', label: 'Contractor' },
  { value: 'Wholesaler', label: 'Wholesaler' },
  { value: 'Manufacturer', label: 'Manufacturer' },
  { value: 'Retailer', label: 'Retailer' },
];

const STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: 'ALL', label: 'Status: All statuses' },
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
];

function buildCustomerDetailsHref(basePath: string, customerId: string | number): string {
  const normalizedBase = basePath.endsWith('/') ? basePath.slice(0, -1) : basePath;
  return `${normalizedBase}/${encodeURIComponent(String(customerId))}`;
}

export function CustomerListView({ basePath = '/sales/customers' }: { basePath?: string }) {
  const { customers, loading, error, reload } = useCustomerList();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  const stats = useMemo(() => {
    const total = customers.length;
    const active = customers.filter((c) => c.status === 'Active').length;
    const credit = customers.filter((c) => c.creditLimit > 0).length;
    return { total, active, credit };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesSearch =
        !q ||
        c.customerCode.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q);

      const matchesType =
        selectedType === 'ALL' || c.type.toLowerCase() === selectedType.toLowerCase();

      const matchesStatus =
        selectedStatus === 'ALL' || c.status.toLowerCase() === selectedStatus.toLowerCase();

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [customers, searchQuery, selectedType, selectedStatus]);

  const formatCredit = (amount: number) => {
    if (!amount || Number(amount) <= 0) return '-';
    return `${Number(amount).toLocaleString()} LKR`;
  };

  const handleExportDoc = () => {
    const rows = [
      ['Customer ID', 'Customer Name', 'Type', 'Phone', 'Credit Limit', 'Status'],
      ...filteredCustomers.map((c) => [
        c.customerCode,
        c.name,
        c.type,
        c.phone,
        c.creditLimit > 0 ? c.creditLimit : '-',
        c.status,
      ]),
    ];

    const csvContent = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'customer-list.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="customer-page">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">Customer List</h1>
          <p className="page-subtitle">Manage customer details, account status, and credit limits.</p>
        </div>

        <div className="header-actions">
          <Button type="button" variant="secondary" onClick={() => void reload()}>
            Refresh
          </Button>
          <Button type="button" variant="secondary" onClick={handleExportDoc}>
            Export Doc
          </Button>
          <Link href={`${basePath}/new`} className={buttonClassName({ variant: 'primary' })}>
            <span>+</span>
            <span>Add Customer</span>
          </Link>
        </div>
      </div>

      {error && (
        <Callout tone="crit" title="Could not load customers">
          {error}
        </Callout>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Customers</span>
          <span className="kpi-value">{stats.total}</span>
          <span className="kpi-sub">All registered customers</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Active Customers</span>
          <span className="kpi-value">{stats.active}</span>
          <span className="kpi-sub">Currently active accounts</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Credit Customers</span>
          <span className="kpi-value">{stats.credit}</span>
          <span className="kpi-sub">Customers with credit terms</span>
        </div>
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

      <DataTable
        caption="Customer List"
        minWidth={820}
        empty={<EmptyState icon="users" title={loading ? 'Loading customers...' : 'No customers found.'} />}
      >
        <thead>
          <tr>
            <th scope="col">Customer ID</th>
            <th scope="col">Customer Name</th>
            <th scope="col">Type</th>
            <th scope="col">Phone</th>
            <th scope="col" className={tableStyles.num}>Credit Limit</th>
            <th scope="col">Status</th>
            <th scope="col" className={tableStyles.actions}>Action</th>
          </tr>
        </thead>
        <tbody>
          {filteredCustomers.map((customer) => (
            <tr key={customer.id}>
              <td className={tableStyles.mono}>{customer.customerCode}</td>
              <td className={tableStyles.strong}>{customer.name}</td>
              <td>{customer.type}</td>
              <td>{customer.phone}</td>
              <td className={tableStyles.num}>{formatCredit(customer.creditLimit)}</td>
              <td>
                <Badge tone={customer.status === 'Active' ? 'ok' : 'crit'}>{customer.status}</Badge>
              </td>
              <td className={tableStyles.actions}>
                <Link
                  href={buildCustomerDetailsHref(basePath, customer.id)}
                  aria-label={`View ${customer.name} details`}
                  className={buttonClassName({ variant: 'ghost', size: 'sm' })}
                >
                  View
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </section>
  );
}
