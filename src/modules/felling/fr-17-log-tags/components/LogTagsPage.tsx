
'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { TextField } from '@/shared/components/ui/TextField';
import { SelectField } from '@/shared/components/ui/SelectField';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';

import { useFelledTrees } from '@/modules/felling/fr-16-felled-trees';
import { useLogRecords } from '../hooks/useLogRecords';
import { createLogRecord, generateLogQR } from '../api/log-tags.api';
import type { LogRecord } from '../types/log-tags.types';
import { QRCodeSVG } from 'qrcode.react';
import { usePermission } from '@/shared/lib/auth/SessionProvider';

import styles from './LogTagsPage.module.css';

export function LogTagsPage() {
  const searchParams = useSearchParams();
  const canCreate = usePermission('trees-felling', 'C');

  const initialTreeId = searchParams.get('treeId') ?? '';
  const initialPermitId = searchParams.get('permitId') ?? '';

  const { items, loading, error, setItems } = useLogRecords();
  const { items: felledTrees } = useFelledTrees();

  const [treeId, setTreeId] = useState(initialTreeId);
  const [logId, setLogId] = useState('');
  const [permitId, setPermitId] = useState(initialPermitId);
  const [qrStatus, setQrStatus] = useState('');

  const [isAddLogOpen, setIsAddLogOpen] = useState(false);
  const [newLogTreeId, setNewLogTreeId] = useState('');
  const [newLogLength, setNewLogLength] = useState('');
  const [newLogDiameter, setNewLogDiameter] = useState('');
  const [newLogRemarks, setNewLogRemarks] = useState('');

  const [selectedLog, setSelectedLog] = useState<LogRecord | null>(null);

  const treeOptions = useMemo(
    () =>
      felledTrees.map((tree) => ({
        value: tree.treeId,
        label: tree.treeId,
      })),
    [felledTrees]
  );

  const selectedTree = felledTrees.find(
    (tree) => tree.treeId === newLogTreeId
  );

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

  async function handleAddLog() {
    if (
      !newLogTreeId ||
      !selectedTree ||
      !newLogLength ||
      !newLogDiameter ||
      Number(newLogLength) <= 0 ||
      Number(newLogDiameter) <= 0
    ) {
      return;
    }

    const newRecord = await createLogRecord({
      treeId: newLogTreeId,
      permitId: selectedTree.permitId,
      length: Number(newLogLength),
      diameter: Number(newLogDiameter),
      remarks: newLogRemarks,
    });

    setItems((currentItems) => [newRecord, ...currentItems]);

    setNewLogTreeId('');
    setNewLogLength('');
    setNewLogDiameter('');
    setNewLogRemarks('');
    setIsAddLogOpen(false);
  }

  async function handleViewQR(item: LogRecord) {
    const updatedRecord = await generateLogQR(item.id);

    if (updatedRecord) {
      setItems((currentItems) =>
        currentItems.map((record) =>
          record.id === updatedRecord.id ? updatedRecord : record
        )
      );

      setSelectedLog(updatedRecord);
    }
  }

  function handleReset() {
    setTreeId('');
    setLogId('');
    setPermitId('');
    setQrStatus('');
  }

  function actionsFor(item: LogRecord): RowMenuItem[] {
    return [
      {
        label: 'View QR',
        icon: 'eye',
        onSelect: () => void handleViewQR(item),
      },
    ];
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

        {canCreate && (
          <Button
            leftIcon={<Icon name="plus" />}
            onClick={() => setIsAddLogOpen(true)}
          >
            Add Log
          </Button>
        )}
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
          <Button variant="secondary" onClick={handleReset}>
            Reset Filters
          </Button>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.tableHeader}>
          <h2 className={styles.sectionTitle}>Log Records</h2>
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
          <>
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
                    <th scope="col">Actions</th>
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
                      <td>
                        <RowMenu
                          label={`Actions for ${item.logId}`}
                          items={actionsFor(item)}
                        />
                      </td>
                    </tr>
                  ))}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={8} className={styles.empty}>
                        No log records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <p className={styles.muted}>
              Total records: {filteredItems.length}
            </p>
          </>
        )}
      </div>

      <Dialog
        open={isAddLogOpen}
        onClose={() => setIsAddLogOpen(false)}
        eyebrow="FR-17"
        title="Add New Log"
        description="Enter the details of the new log record."
        size="lg"
        bodyTone="sections"
      >
        <FormSection
          number="01"
          title="Log Information"
          description="Enter the details of the log."
        >
          <SelectField
            label="Tree ID"
            options={treeOptions}
            placeholder="Select a tree"
            value={newLogTreeId}
            onChange={(event) => setNewLogTreeId(event.target.value)}
            required
          />

          <TextField
            label="Permit ID"
            value={selectedTree?.permitId ?? ''}
            readOnly
            hint="Automatically filled from the selected tree."
          />

          <TextField
            label="Length (m)"
            type="number"
            min="0"
            step="0.01"
            value={newLogLength}
            onChange={(event) => setNewLogLength(event.target.value)}
            required
          />

          <TextField
            label="Diameter (cm)"
            type="number"
            min="0"
            step="0.01"
            value={newLogDiameter}
            onChange={(event) => setNewLogDiameter(event.target.value)}
            required
          />

          <TextField
            label="Remarks"
            value={newLogRemarks}
            onChange={(event) => setNewLogRemarks(event.target.value)}
          />
        </FormSection>

        <div className={styles.formActions}>
          <Button
            variant="secondary"
            onClick={() => setIsAddLogOpen(false)}
          >
            Cancel
          </Button>

          <Button onClick={() => void handleAddLog()}>
            Save & Generate QR
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
        eyebrow="FR-17"
        title="QR Tag Preview"
        description="Preview the QR tag for the selected log record."
        size="md"
      >
        {selectedLog && (
          <div className={styles.qrPreview}>
            <div className={styles.qrCode}>
              <QRCodeSVG
                value={JSON.stringify({
                  logId: selectedLog.logId,
                  treeId: selectedLog.treeId,
                  permitId: selectedLog.permitId,
                })}
                size={180}
                level="M"
                includeMargin
              />
            </div>

            <h3>{selectedLog.logId}</h3>
            <p>Tree ID: {selectedLog.treeId}</p>
            <p>Permit ID: {selectedLog.permitId}</p>
            <p>Length: {selectedLog.length} m</p>
            <p>Diameter: {selectedLog.diameter} cm</p>

            <Button onClick={() => window.print()}>
              Print QR Tag
            </Button>
          </div>
        )}
      </Dialog>
    </section>
  );
}
