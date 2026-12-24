'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { api } from '@/shared/lib/api-client';
import styles from './SuppliersPage.module.css';

type BackendSupplier = {
  id: number;
  supplierCode: string;
  name: string | null;
  category: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  status: string;
  version: number;
};

type Supplier = {
  id: number;
  supplierCode: string;
  name: string;
  category: string;
  phone: string;
  email: string;
  status: string;
};

type SupplierPageResponse = {
  items: BackendSupplier[];
  page: number;
  pageSize: number;
  totalItems: number;
};

export function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Categories');
  const [status, setStatus] = useState('All Statuses');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedCategory, setAppliedCategory] = useState('All Categories');
  const [appliedStatus, setAppliedStatus] = useState('All Statuses');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;

    async function loadSuppliers() {
      try {
        setLoading(true);
        setError('');

        const response = await api.get<SupplierPageResponse>(
          '/procurement/suppliers',
          { query: { page: 1, pageSize: 100 } },
        );

        if (!active) return;

        setSuppliers((response.items ?? []).map((item) => ({
          id: item.id,
          supplierCode: item.supplierCode,
          name: item.name ?? '',
          category: item.category ?? '',
          phone: item.phone ?? '',
          email: item.email ?? '',
          status: item.status ?? 'PENDING',
        })));
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load suppliers.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadSuppliers();

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(
    () => ['All Categories', ...Array.from(
      new Set(suppliers.map((supplier) => supplier.category).filter(Boolean)),
    )],
    [suppliers],
  );

  const filtered = useMemo(() => suppliers.filter((supplier) => {
    const term = appliedSearch.toLowerCase();

    const matchesSearch =
      supplier.name.toLowerCase().includes(term) ||
      supplier.supplierCode.toLowerCase().includes(term);

    const matchesCategory =
      appliedCategory === 'All Categories' ||
      supplier.category === appliedCategory;

    const normalizedStatus =
      supplier.status === 'APPROVED' ? 'Approved' :
      supplier.status === 'PENDING' ? 'Pending' :
      supplier.status === 'BLOCKED' ? 'Blocked' : supplier.status;

    const matchesStatus =
      appliedStatus === 'All Statuses' ||
      normalizedStatus === appliedStatus;

    return matchesSearch && matchesCategory && matchesStatus;
  }), [suppliers, appliedSearch, appliedCategory, appliedStatus]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleSuppliers = filtered.slice((page - 1) * pageSize, page * pageSize);
  const approvedCount = suppliers.filter((item) => item.status === 'APPROVED').length;
  const pendingCount = suppliers.filter((item) => item.status === 'PENDING').length;
  const blockedCount = suppliers.filter((item) => item.status === 'BLOCKED').length;

  function applyFilters() {
    setAppliedSearch(search);
    setAppliedCategory(category);
    setAppliedStatus(status);
    setPage(1);
  }

  function resetFilters() {
    setSearch('');
    setCategory('All Categories');
    setStatus('All Statuses');
    setAppliedSearch('');
    setAppliedCategory('All Categories');
    setAppliedStatus('All Statuses');
    setPage(1);
  }

  function displayStatus(value: string) {
    if (value === 'APPROVED') return 'Approved';
    if (value === 'PENDING') return 'Pending';
    if (value === 'BLOCKED') return 'Blocked';
    return value;
  }

  function statusTone(value: string): 'ok' | 'neutral' | 'crit' {
    if (value === 'APPROVED') return 'ok';
    if (value === 'BLOCKED') return 'crit';
    return 'neutral';
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Supplier Management"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Suppliers' },
        ]}
        description="Manage supplier information and supplier records."
        actions={
          <Link href="/procurement/suppliers/create" className={styles.addLink}>
            <Icon name="plus" size={17} />
            Add New Supplier
          </Link>
        }
      />

      <div className={styles.stats}>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Total Suppliers</span>
          <strong className={styles.statValue}>{suppliers.length}</strong>
          <span className={styles.statHint}>All registered suppliers</span>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Approved Suppliers</span>
          <strong className={styles.statValue}>{approvedCount}</strong>
          <span className={styles.statHint}>Approved by management</span>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Pending Suppliers</span>
          <strong className={styles.statValue}>{pendingCount}</strong>
          <span className={styles.statHint}>Awaiting approval</span>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Blocked Suppliers</span>
          <strong className={styles.statValue}>{blockedCount}</strong>
          <span className={styles.statHint}>Currently blocked</span>
        </Card>
      </div>

      <Card className={styles.filterCard}>
        <div className={styles.filterGrid}>
          <label className={styles.field}>
            <span>Search Supplier</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && applyFilters()}
              placeholder="Search supplier name or code"
            />
          </label>
          <label className={styles.field}>
            <span>Category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All Statuses</option>
              <option>Pending</option>
              <option>Approved</option>
              <option>Blocked</option>
            </select>
          </label>
          <div className={styles.filterActions}>
            <Button onClick={applyFilters} leftIcon={<Icon name="search" size={16} />}>
              Search
            </Button>
            <Button variant="secondary" onClick={resetFilters}>Reset</Button>
          </div>
        </div>
      </Card>

      <Card className={styles.tableCard} title="Supplier List" subtitle={`${filtered.length} supplier records`}>
        {error && <p role="alert">{error}</p>}

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Supplier ID</th>
                <th>Supplier Name</th>
                <th>Category</th>
                <th>Contact Number</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className={styles.empty}>Loading suppliers...</td></tr>
              )}

              {!loading && visibleSuppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td className={styles.idCell}>{supplier.supplierCode}</td>
                  <td>
                    <div className={styles.supplierName}>{supplier.name}</div>
                    <div className={styles.email}>{supplier.email}</div>
                  </td>
                  <td>{supplier.category || '—'}</td>
                  <td>{supplier.phone || '—'}</td>
                  <td>
                    <Badge tone={statusTone(supplier.status)}>
                      {displayStatus(supplier.status)}
                    </Badge>
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <Link href={`/procurement/suppliers/${supplier.id}`} className={styles.actionLink}>
                        View
                      </Link>
                      <Link href={`/procurement/suppliers/${supplier.id}/edit`} className={styles.actionLink}>
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}

              {!loading && visibleSuppliers.length === 0 && (
                <tr>
                  <td colSpan={6} className={styles.empty}>No supplier records found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.pagination}>
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} suppliers
          </span>
          <div className={styles.pageButtons}>
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
              Previous
            </Button>
            <span className={styles.pageNumber}>Page {page} of {totalPages}</span>
            <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
