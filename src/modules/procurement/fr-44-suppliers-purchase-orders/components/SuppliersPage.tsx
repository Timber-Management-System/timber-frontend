'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './SuppliersPage.module.css';

type Supplier = {
  id: string;
  name: string;
  category: string;
  contactPerson: string;
  phone: string;
  email: string;
  status: 'Active' | 'Inactive';
};

const initialSuppliers: Supplier[] = [
  { id: 'SUP-001', name: 'Lanka Timber Suppliers', category: 'Timber', contactPerson: 'Nimal Perera', phone: '071 234 5678', email: 'info@lankatimber.lk', status: 'Active' },
  { id: 'SUP-002', name: 'Green Wood Industries', category: 'Timber', contactPerson: 'Kamal Silva', phone: '077 345 6789', email: 'sales@greenwood.lk', status: 'Active' },
  { id: 'SUP-003', name: 'Forest Products Lanka', category: 'Raw Materials', contactPerson: 'Sunil Fernando', phone: '076 456 7890', email: 'contact@forestproducts.lk', status: 'Active' },
  { id: 'SUP-004', name: 'ABC Hardware', category: 'Hardware', contactPerson: 'Ruwan Jayasinghe', phone: '075 567 8901', email: 'abc@hardware.lk', status: 'Inactive' },
  { id: 'SUP-005', name: 'National Timber Mart', category: 'Timber', contactPerson: 'Saman Kumara', phone: '072 678 9012', email: 'info@nationaltimber.lk', status: 'Active' },
  { id: 'SUP-006', name: 'Prime Packaging Solutions', category: 'Packaging', contactPerson: 'Dilshan Perera', phone: '070 789 0123', email: 'prime@packaging.lk', status: 'Active' },
  { id: 'SUP-007', name: 'Wood Tech Supplies', category: 'Equipment', contactPerson: 'Ajith Silva', phone: '078 890 1234', email: 'woodtech@example.lk', status: 'Inactive' },
  { id: 'SUP-008', name: 'Ceylon Forest Resources', category: 'Raw Materials', contactPerson: 'Chamara Bandara', phone: '074 901 2345', email: 'ceylonforest@example.lk', status: 'Active' },
];

export function SuppliersPage() {
  const [suppliers] = useState(initialSuppliers);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Categories');
  const [status, setStatus] = useState('All Statuses');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedCategory, setAppliedCategory] = useState('All Categories');
  const [appliedStatus, setAppliedStatus] = useState('All Statuses');
  const [page, setPage] = useState(1);

  const categories = useMemo(
    () => ['All Categories', ...Array.from(new Set(suppliers.map((supplier) => supplier.category)))],
    [suppliers],
  );

  const filtered = useMemo(() => suppliers.filter((supplier) => {
    const term = appliedSearch.toLowerCase();
    const matchesSearch =
      supplier.name.toLowerCase().includes(term) ||
      supplier.id.toLowerCase().includes(term);
    const matchesCategory =
      appliedCategory === 'All Categories' || supplier.category === appliedCategory;
    const matchesStatus =
      appliedStatus === 'All Statuses' || supplier.status === appliedStatus;

    return matchesSearch && matchesCategory && matchesStatus;
  }), [suppliers, appliedSearch, appliedCategory, appliedStatus]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleSuppliers = filtered.slice((page - 1) * pageSize, page * pageSize);
  const activeCount = suppliers.filter((supplier) => supplier.status === 'Active').length;
  const inactiveCount = suppliers.length - activeCount;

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
          <span className={styles.statLabel}>Active Suppliers</span>
          <strong className={styles.statValue}>{activeCount}</strong>
          <span className={styles.statHint}>Currently active</span>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Inactive Suppliers</span>
          <strong className={styles.statValue}>{inactiveCount}</strong>
          <span className={styles.statHint}>Currently inactive</span>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Supplier Categories</span>
          <strong className={styles.statValue}>{categories.length - 1}</strong>
          <span className={styles.statHint}>Available categories</span>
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
              placeholder="Search supplier name or ID"
            />
          </label>
          <label className={styles.field}>
            <span>Category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All Statuses</option>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </label>
          <div className={styles.filterActions}>
            <Button onClick={applyFilters} leftIcon={<Icon name="search" size={16} />}>Search</Button>
            <Button variant="secondary" onClick={resetFilters}>Reset</Button>
          </div>
        </div>
      </Card>

      <Card className={styles.tableCard} title="Supplier List" subtitle={`${filtered.length} supplier records`}>
        <DataTable caption="Supplier list" minWidth={760}>
            <thead>
              <tr>
                <th scope="col">Supplier ID</th>
                <th scope="col">Supplier Name</th>
                <th scope="col">Category</th>
                <th scope="col">Contact Number</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleSuppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td className={tableStyles.mono}>{supplier.id}</td>
                  <td>
                    <div className={styles.supplierName}>{supplier.name}</div>
                    <div className={styles.email}>{supplier.email}</div>
                  </td>
                  <td>{supplier.category}</td>
                  <td>{supplier.phone}</td>
                  <td>
                    <Badge tone={supplier.status === 'Active' ? 'ok' : 'neutral'}>
                      {supplier.status}
                    </Badge>
                  </td>
                  <td className={tableStyles.actions}>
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
              {visibleSuppliers.length === 0 && (
                <tr>
                  <td colSpan={6} className={styles.empty}>No supplier records found.</td>
                </tr>
              )}
            </tbody>
          </DataTable>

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
