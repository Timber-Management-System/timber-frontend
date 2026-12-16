'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { Button, buttonClassName } from '@/shared/components/ui/Button';

import { useDialog } from '../hooks/useDialog';
import type { InspectionRecord } from '../types';
import {
  calculateAvailableStock,
  formatDate,
  formatDateTime,
  formatQuantity,
  formatVolume,
  formatVolumeFixed,
  getAvailabilityLabel,
  getInspectorLabel,
  getStatusLabel,
} from '../utils/inspection-helpers';
import { DEFECT_TYPE_OPTIONS, DEFECT_SEVERITY_OPTIONS } from '../utils/inspection-options';
import { GradeBadge, StatusBadge } from './InspectionBadges';
import { Glyph } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

/** The stock-movement screen belongs to FR-31; FR-28 only links to it. */
const STOCK_MOVEMENTS_ROUTE = '/inventory/stock-movements';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.detail}>
      <dt className={styles.detailLabel}>{label}</dt>
      <dd className={styles.detailValue}>{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className={styles.drawerSection} aria-labelledby={id}>
      <h3 id={id} className={styles.drawerSectionTitle}>
        {title}
      </h3>
      {children}
    </section>
  );
}

const labelOf = <T extends string>(options: { value: T; label: string }[], value: T) =>
  options.find((option) => option.value === value)?.label ?? value;

/**
 * Right-hand drawer with the record details (page 2 of FR-28.pdf). Stock and traceability values are
 * display-only mock context: FR-28 contains no inventory logic.
 */
export function InspectionDetailsDrawer({ record, onClose }: { record: InspectionRecord; onClose: () => void }) {
  const titleId = useId();
  const drawerRef = useRef<HTMLElement>(null);
  useDialog(drawerRef, onClose);

  const { timber, traceability, stock, defects, information } = record;
  const availability = getAvailabilityLabel(record.status);
  const hasDefect = defects.defectType !== 'NONE';

  return createPortal(
    <div className={styles.overlay} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside
        ref={drawerRef}
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className={styles.drawerHeader}>
          <div>
            <p className={styles.kicker}>Record details</p>
            <h2 id={titleId} className={`${styles.drawerTitle} ${styles.mono}`}>
              {record.id}
            </h2>
            <p className={styles.drawerSubtitle}>
              {timber.timberType || record.stockType} · Last updated {formatDateTime(record.updatedAt)}
            </p>
          </div>
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close record details">
            <Glyph name="close" size={16} />
          </button>
        </header>

        <div className={styles.drawerBody}>
          <div className={styles.drawerStatusRow}>
            <span
              className={`${styles.badge} ${styles.availability} ${record.status === 'PASSED' ? styles.statusPassed : ''}`}
            >
              {availability}
            </span>
            <span className={styles.drawerNote}>Inspection record (mock data)</span>
          </div>

          <Section title="General information">
            <dl className={styles.detailGrid}>
              <Detail label="Stock type">{record.stockType}</Detail>
              <Detail label="Species">{timber.species || '-'}</Detail>
              <Detail label="Quantity">{timber.quantity > 0 ? formatQuantity(timber.quantity, 'pieces') : '-'}</Detail>
              <Detail label="Total volume">{timber.volume > 0 ? formatVolumeFixed(timber.volume) : '-'}</Detail>
              <Detail label="Grade">
                <GradeBadge grade={record.grade} />
              </Detail>
              <Detail label="Dimensions">{timber.dimensions || '-'}</Detail>
              <Detail label="Storage location">{timber.storageLocation || '-'}</Detail>
              <Detail label="Current status">
                <StatusBadge status={record.status} />
              </Detail>
            </dl>
          </Section>

          <Section title="Inspection summary">
            <dl className={styles.detailGrid}>
              <Detail label="Inspector">{getInspectorLabel(information.inspector)}</Detail>
              <Detail label="Inspection date">{formatDate(information.inspectionDate)}</Detail>
              <Detail label="Production batch">
                <span className={styles.mono}>{information.productionBatchId || '-'}</span>
              </Detail>
              <Detail label="Timber / batch ID">
                <span className={styles.mono}>{timber.timberBatchId || '-'}</span>
              </Detail>
              <Detail label="Defect">
                {hasDefect
                  ? `${labelOf(DEFECT_TYPE_OPTIONS, defects.defectType)} · ${labelOf(DEFECT_SEVERITY_OPTIONS, defects.severity)}`
                  : 'No significant defect'}
              </Detail>
              <Detail label="Affected">
                {hasDefect
                  ? `${formatQuantity(defects.affectedQuantity)} · ${formatVolume(defects.affectedVolume)}`
                  : '-'}
              </Detail>
            </dl>
            {(defects.defectDescription || defects.remarks) && (
              <div className={styles.notes}>
                {defects.defectDescription && (
                  <p>
                    <strong>Defect description:</strong> {defects.defectDescription}
                  </p>
                )}
                {defects.remarks && (
                  <p>
                    <strong>Remarks:</strong> {defects.remarks}
                  </p>
                )}
              </div>
            )}
            {record.evidence.length > 0 && (
              <ul className={styles.thumbList} aria-label="Inspection photographs">
                {record.evidence.map((item) => (
                  <li key={item.id}>
                    <Image
                      src={item.previewUrl}
                      alt={`Inspection photograph ${item.name}`}
                      width={72}
                      height={72}
                      unoptimized
                      className={styles.thumb}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Traceability">
            <dl className={styles.detailGrid}>
              <Detail label="Original Tree ID">
                <span className={styles.mono}>{traceability.originalTreeId}</span>
              </Detail>
              <Detail label="Permit ID">
                <span className={styles.mono}>{traceability.permitId}</span>
              </Detail>
              <Detail label="Log ID">
                <span className={styles.mono}>{traceability.logId}</span>
              </Detail>
              <Detail label="Production Order">
                {traceability.productionOrderId ? (
                  <span className={styles.mono}>{traceability.productionOrderId}</span>
                ) : (
                  'Not assigned'
                )}
              </Detail>
              <Detail label="Quality Inspection">{getStatusLabel(record.status)}</Detail>
            </dl>
          </Section>

          <Section title="Stock information">
            <dl className={styles.detailGrid}>
              <Detail label="Received">{formatVolumeFixed(stock.received)}</Detail>
              <Detail label="Processed">{formatVolumeFixed(stock.processed)}</Detail>
              <Detail label="Reserved">{formatVolumeFixed(stock.reserved)}</Detail>
              <Detail label="Dispatched">{formatVolumeFixed(stock.dispatched)}</Detail>
              {stock.isolated > 0 && <Detail label="Isolated from sales">{formatVolumeFixed(stock.isolated)}</Detail>}
              <Detail label="Available">{formatVolumeFixed(calculateAvailableStock(record))}</Detail>
            </dl>
          </Section>

          <Section title="Movement history">
            <ol className={styles.timeline}>
              {record.movements.map((movement) => (
                <li key={movement.id} className={styles.timelineItem}>
                  <p className={styles.timelineTitle}>{movement.description}</p>
                  <p className={styles.timelineMeta}>
                    {formatDateTime(movement.occurredAt)} · {movement.user}
                  </p>
                </li>
              ))}
            </ol>
          </Section>
        </div>

        <footer className={styles.drawerFooter}>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {/* Recording a stock movement is FR-31, so this only links to that screen. */}
          <Link href={STOCK_MOVEMENTS_ROUTE} className={buttonClassName({ variant: 'primary' })}>
            <Glyph name="move" size={16} />
            Record movement
          </Link>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
