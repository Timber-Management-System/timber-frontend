'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { Badge } from '@/shared/components/ui/Badge';
import { useLogRecords } from '../hooks/useLogRecords';

import styles from './LogTagsPage.module.css';

export function LogTagsPage() {
  const searchParams = useSearchParams();

  const initialTreeId = searchParams.get('treeId') ?? '';
  const initialPermitId = searchParams.get('permitId') ?? '';

  const { items, loading, error } = useLogRecords();

  const [treeId, setTreeId] = useState(initialTreeId);
  const [logId, setLogId] = useState('');
  const [permitId, setPermitId] = useState(initialPermitId);
  const [qrStatus, setQrStatus] = useState('');

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      return (
        item.treeId.toLowerCase().includes(treeId.toLowerCase().trim()) &&
        item.logId.toLowerCase().includes(logId.toLowerCase().trim()) &&
        item.permitId.toLowerCase().includes(permitId.toLowerCase().trim()) &&
        (!qrStatus || item.qrStatus === qrStatus)
      );
    });
  }, [items, treeId, logId, permitId, qrStatus]);

  function handleReset() {
    setTreeId('');
    setLogId('');
    setPermitId('');
    setQrStatus('');
  }

  return (
    <section className={styles.page} aria-labelledby="log-tags-title">
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>FR-17</p>
          <h1 id="log-tags-title" className={styles.title}>
            Log IDs & QR Tags
          </h1>
          <p className={styles.description}>
            Manage log records and their QR tag generation status.
          </p>
        </div>
      </header>

      <div className={styles.filterCard}>
        <h2 className={styles.sectionTitle}>Search Log Records</h2>

        <div className={styles.filterGrid}>
          <label className={styles.filterField}>
            Tree ID
            <input
              type="text"
              placeholder="Enter Tree ID"
              value={treeId}
              onChange={(event) => setTreeId(event.target.value)}
            />
          </label>

          <label className={styles.filterField}>
            Log ID
            <input
              type="text"
              placeholder="Enter Log ID"
              value={logId}
              onChange={(event) => setLogId(event.target.value)}
            />
          </label>

          <label className={styles.filterField}>
            Permit ID
            <input
              type="text"
              placeholder="Enter Permit ID"
              value={permitId}
              onChange={(event) => setPermitId(event.target.value)}
            />
          </label>

          <label className={styles.filterField}>
            QR Status
            <select
              value={qrStatus}
              onChange={(event) => setQrStatus(event.target.value)}
            >
              <option value="">All statuses</option>
              <option value="GENERATED">Generated</option>
              <option value="PENDING">Pending</option>
            </select>
          </label>
        </div>

        <div className={styles.filterActions}>
          <button type="button" onClick={handleReset}>
            Reset Filters
          </button>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.tableHeader}>
          <h2 className={styles.sectionTitle}>Log Records</h2>
          <span className={styles.count}>
            Total: {filteredItems.length}
          </span>
        </div>

        {loading && (
          <p className={styles.muted}>Loading log records...</p>
        )}

        {Boolean(error) && (
          <p className={styles.error} role="alert">
            Could not load log records. Please try again.
          </p>
        )}

        {!loading && !error && (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Log ID</th>
                  <th scope="col">Tree ID</th>
                  <th scope="col">Permit ID</th>
                  <th scope="col">Length (m)</th>
                  <th scope="col">Diameter (cm)</th>
                  <th scope="col">QR Status</th>
                </tr>
              </thead>

              <tbody>
                {filteredItems.map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td className={styles.ref}>{item.logId}</td>
                    <td className={styles.ref}>{item.treeId}</td>
                    <td className={styles.ref}>{item.permitId}</td>
                    <td>{item.length}</td>
                    <td>{item.diameter}</td>
                    <td>
                      <Badge
                        tone={item.qrStatus === 'GENERATED' ? 'ok' : 'warn'}
                      >
                        {item.qrStatus === 'GENERATED'
                          ? 'Generated'
                          : 'Pending'}
                      </Badge>
                    </td>
                  </tr>
                ))}

                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className={styles.empty}>
                      No log records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}