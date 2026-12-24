'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { api } from '@/shared/lib/api-client';
import styles from './GoodsReceivedPage.module.css';

type GRN = {
  id: number;
  grnNo?: string;
  poId: number;
  supplierId: number;
  receivedOn: string;
  status: string;
};

type GRNLine = { qtyReceived?: number };
type Supplier = { id: number; name?: string; supplierName?: string; supplierCode?: string };
type PurchaseOrder = { id: number; poNo?: string };

type GoodsReceivedNote = {
  id: number;
  grnNo: string;
  poNumber: string;
  supplier: string;
  receivedDate: string;
  quantity: number;
  status: 'Received' | 'Pending';
};

function unwrap(value: any): any {
  return value?.data ?? value;
}

function getItems(value: any): any[] {
  const result = unwrap(value);
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.items)) return result.items;
  if (Array.isArray(result?.content)) return result.content;
  return [];
}

export function GoodsReceivedPage() {
  const [grns, setGrns] = useState<GoodsReceivedNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All Statuses');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('All Statuses');
  const [appliedDateFrom, setAppliedDateFrom] = useState('');
  const [appliedDateTo, setAppliedDateTo] = useState('');
  const [page, setPage] = useState(1);

  const loadGRNs = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const [grnResponse, supplierResponse, poResponse] = await Promise.all([
        api.get('/procurement/goods-received?page=1&pageSize=100'),
        api.get('/procurement/suppliers?page=1&pageSize=100'),
        api.get('/procurement/purchase-orders?page=1&pageSize=100'),
      ]);

      const records = getItems(grnResponse) as GRN[];
      const suppliers = getItems(supplierResponse) as Supplier[];
      const orders = getItems(poResponse) as PurchaseOrder[];

      const supplierMap = new Map(suppliers.map((item) => [
        item.id,
        item.name || item.supplierName || item.supplierCode || `Supplier #${item.id}`,
      ]));

      const poMap = new Map(orders.map((item) => [
        item.id,
        item.poNo || `PO #${item.id}`,
      ]));

      const mapped = await Promise.all(records.map(async (record) => {
        let quantity = 0;

        try {
          const response = await api.get(
            `/procurement/goods-received/${record.id}/lines`,
          );
          quantity = getItems(response).reduce(
            (sum: number, line: GRNLine) => sum + Number(line.qtyReceived || 0),
            0,
          );
        } catch {
          quantity = 0;
        }

        return {
          id: record.id,
          grnNo: record.grnNo || `GRN #${record.id}`,
          poNumber: poMap.get(record.poId) || `PO #${record.poId}`,
          supplier: supplierMap.get(record.supplierId) || `Supplier #${record.supplierId}`,
          receivedDate: record.receivedOn || '',
          quantity,
          status: record.status === 'POSTED' ? 'Received' : 'Pending',
        } as GoodsReceivedNote;
      }));

      setGrns(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load GRNs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGRNs();
  }, [loadGRNs]);

  const filtered = useMemo(() => {
    const term = appliedSearch.toLowerCase();

    return grns.filter((grn) => {
      const matchesSearch =
        grn.grnNo.toLowerCase().includes(term) ||
        grn.poNumber.toLowerCase().includes(term) ||
        grn.supplier.toLowerCase().includes(term);

      const matchesStatus =
        appliedStatus === 'All Statuses' || grn.status === appliedStatus;

      const matchesFrom = !appliedDateFrom || grn.receivedDate >= appliedDateFrom;
      const matchesTo = !appliedDateTo || grn.receivedDate <= appliedDateTo;

      return matchesSearch && matchesStatus && matchesFrom && matchesTo;
    });
  }, [grns, appliedSearch, appliedStatus, appliedDateFrom, appliedDateTo]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleGRNs = filtered.slice((page - 1) * pageSize, page * pageSize);
  const receivedCount = grns.filter((item) => item.status === 'Received').length;
  const pendingCount = grns.filter((item) => item.status === 'Pending').length;

  function applyFilters() {
    setAppliedSearch(search);
    setAppliedStatus(status);
    setAppliedDateFrom(dateFrom);
    setAppliedDateTo(dateTo);
    setPage(1);
  }

  function resetFilters() {
    setSearch('');
    setStatus('All Statuses');
    setDateFrom('');
    setDateTo('');
    setAppliedSearch('');
    setAppliedStatus('All Statuses');
    setAppliedDateFrom('');
    setAppliedDateTo('');
    setPage(1);
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Goods Received Notes"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Goods Received Notes' },
        ]}
        description="View and manage goods received from suppliers."
        actions={
          <Link href="/procurement/goods-received/create" className={styles.addLink}>
            <Icon name="plus" size={17} />
            Add New GRN
          </Link>
        }
      />

      <div className={styles.stats}>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Total GRNs</span>
          <strong className={styles.statValue}>{grns.length}</strong>
          <span className={styles.statHint}>All goods received notes</span>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Received</span>
          <strong className={styles.statValue}>{receivedCount}</strong>
          <span className={styles.statHint}>Posted goods received records</span>
        </Card>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Pending</span>
          <strong className={styles.statValue}>{pendingCount}</strong>
          <span className={styles.statHint}>Draft records awaiting posting</span>
        </Card>
      </div>

      <Card className={styles.filterCard}>
        <div className={styles.filterGrid}>
          <label className={styles.field}>
            <span>Search GRN / PO / Supplier</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && applyFilters()}
              placeholder="Enter GRN number, PO number or supplier"
            />
          </label>
          <label className={styles.field}>
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All Statuses</option>
              <option>Received</option>
              <option>Pending</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Received Date From</span>
            <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
          </label>
          <label className={styles.field}>
            <span>Received Date To</span>
            <input type="date" min={dateFrom || undefined} value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
          </label>
          <div className={styles.filterActions}>
            <Button onClick={applyFilters} leftIcon={<Icon name="search" size={16} />}>Filter</Button>
            <Button variant="secondary" onClick={resetFilters}>Reset Filters</Button>
          </div>
        </div>
      </Card>

      {error && (
        <Card>
          <div role="alert">
            <p>{error}</p>
            <Button size="sm" variant="secondary" onClick={() => void loadGRNs()}>Retry</Button>
          </div>
        </Card>
      )}

      <Card className={styles.tableCard} title="Goods Received Notes" subtitle={`${filtered.length} goods received records`}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>GRN Number</th>
                <th>PO Number</th>
                <th>Supplier</th>
                <th>Received Date</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className={styles.empty}>Loading goods received records...</td></tr>
              ) : (
                <>
                  {visibleGRNs.map((grn) => (
                    <tr key={grn.id}>
                      <td className={styles.idCell}>{grn.grnNo}</td>
                      <td>{grn.poNumber}</td>
                      <td><span className={styles.supplierName}>{grn.supplier}</span></td>
                      <td>
                        {grn.receivedDate
                          ? new Date(`${grn.receivedDate}T00:00:00`).toLocaleDateString('en-GB', {
                              day: '2-digit', month: 'short', year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td>{grn.quantity.toLocaleString('en-US')}</td>
                      <td>
                        <Badge tone={grn.status === 'Received' ? 'ok' : 'warn'}>{grn.status}</Badge>
                      </td>
                      <td>
                        <Link href={`/procurement/goods-received/${grn.id}`} className={styles.actionLink}>View</Link>
                      </td>
                    </tr>
                  ))}
                  {visibleGRNs.length === 0 && (
                    <tr><td colSpan={7} className={styles.empty}>No goods received records found.</td></tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.pagination}>
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} records
          </span>
          <div className={styles.pageButtons}>
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
            <span className={styles.pageNumber}>Page {page} of {totalPages}</span>
            <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
