'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import { useDialog } from '../hooks/useDialog';
import type { InspectionRecord } from '../types';
import {
  calculateAvailableStock,
  formatDate,
  formatDateTime,
  formatQuantity,
  formatVolume,
  formatVolumeFixed,
} from '../utils/inspection-helpers';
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

/**
 * Right-hand drawer with the record details (page 2 of FR-28.pdf). Stock and traceability values are
 * display-only mock context: FR-28 contains no inventory logic.
 */
export function InspectionDetailsDrawer({ record, onClose }: { record: InspectionRecord; onClose: () => void }) {
  const t = useT();
  const titleId = useId();
  const drawerRef = useRef<HTMLElement>(null);
  useDialog(drawerRef, onClose);

  const { timber, traceability, stock, defects, information } = record;
  const availability = t(`qualityGrading.availability.${record.status}`);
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
            <p className={styles.kicker}>{t('qualityGrading.drawer.kicker')}</p>
            <h2 id={titleId} className={`${styles.drawerTitle} ${styles.mono}`}>
              {record.id}
            </h2>
            <p className={styles.drawerSubtitle}>
              {t('qualityGrading.drawer.subtitle', {
                type: timber.timberType || record.stockType,
                date: formatDateTime(record.updatedAt),
              })}
            </p>
          </div>
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label={t('qualityGrading.drawer.closeAria')}>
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
            <span className={styles.drawerNote}>{t('qualityGrading.drawer.note')}</span>
          </div>

          <Section title={t('qualityGrading.drawer.general')}>
            <dl className={styles.detailGrid}>
              <Detail label={t('qualityGrading.detail.stockType')}>{record.stockType}</Detail>
              <Detail label={t('qualityGrading.detail.species')}>{timber.species || '-'}</Detail>
              <Detail label={t('qualityGrading.detail.quantity')}>{timber.quantity > 0 ? `${formatQuantity(timber.quantity, '')}`.trim() + ` ${t('qualityGrading.unit.pieces')}` : '-'}</Detail>
              <Detail label={t('qualityGrading.detail.totalVolume')}>{timber.volume > 0 ? formatVolumeFixed(timber.volume) : '-'}</Detail>
              <Detail label={t('qualityGrading.detail.grade')}>
                <GradeBadge grade={record.grade} />
              </Detail>
              <Detail label={t('qualityGrading.detail.dimensions')}>{timber.dimensions || '-'}</Detail>
              <Detail label={t('qualityGrading.detail.storageLocation')}>{timber.storageLocation || '-'}</Detail>
              <Detail label={t('qualityGrading.detail.currentStatus')}>
                <StatusBadge status={record.status} />
              </Detail>
            </dl>
          </Section>

          <Section title={t('qualityGrading.drawer.summary')}>
            <dl className={styles.detailGrid}>
              <Detail label={t('qualityGrading.detail.inspector')}>
                {information.inspector || t('qualityGrading.table.unassigned')}
              </Detail>
              <Detail label={t('qualityGrading.detail.inspectionDate')}>{formatDate(information.inspectionDate)}</Detail>
              <Detail label={t('qualityGrading.detail.productionBatch')}>
                <span className={styles.mono}>{information.productionBatchId || '-'}</span>
              </Detail>
              <Detail label={t('qualityGrading.detail.timberBatch')}>
                <span className={styles.mono}>{timber.timberBatchId || '-'}</span>
              </Detail>
              <Detail label={t('qualityGrading.detail.defect')}>
                {hasDefect
                  ? `${t(`qualityGrading.defectType.${defects.defectType}`)} · ${t(`qualityGrading.severity.${defects.severity}`)}`
                  : t('qualityGrading.drawer.noDefect')}
              </Detail>
              <Detail label={t('qualityGrading.detail.affected')}>
                {hasDefect
                  ? `${formatQuantity(defects.affectedQuantity)} · ${formatVolume(defects.affectedVolume)}`
                  : '-'}
              </Detail>
            </dl>
            {(defects.defectDescription || defects.remarks) && (
              <div className={styles.notes}>
                {defects.defectDescription && (
                  <p>
                    <strong>{t('qualityGrading.detail.defectDescription')}</strong> {defects.defectDescription}
                  </p>
                )}
                {defects.remarks && (
                  <p>
                    <strong>{t('qualityGrading.detail.remarks')}</strong> {defects.remarks}
                  </p>
                )}
              </div>
            )}
            {record.evidence.length > 0 && (
              <ul className={styles.thumbList} aria-label={t('qualityGrading.drawer.photos')}>
                {record.evidence.map((item) => (
                  <li key={item.id}>
                    <Image
                      src={item.previewUrl}
                      alt={t('qualityGrading.drawer.photoAlt', { name: item.name })}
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

          <Section title={t('qualityGrading.drawer.traceability')}>
            <dl className={styles.detailGrid}>
              <Detail label={t('qualityGrading.detail.treeId')}>
                <span className={styles.mono}>{traceability.originalTreeId}</span>
              </Detail>
              <Detail label={t('qualityGrading.detail.permitId')}>
                <span className={styles.mono}>{traceability.permitId}</span>
              </Detail>
              <Detail label={t('qualityGrading.detail.logId')}>
                <span className={styles.mono}>{traceability.logId}</span>
              </Detail>
              <Detail label={t('qualityGrading.detail.productionOrder')}>
                {traceability.productionOrderId ? (
                  <span className={styles.mono}>{traceability.productionOrderId}</span>
                ) : (
                  t('qualityGrading.drawer.notAssigned')
                )}
              </Detail>
              <Detail label={t('qualityGrading.detail.qualityInspection')}>{t(`qualityGrading.status.${record.status}`)}</Detail>
            </dl>
          </Section>

          <Section title={t('qualityGrading.drawer.stock')}>
            <dl className={styles.detailGrid}>
              <Detail label={t('qualityGrading.detail.received')}>{formatVolumeFixed(stock.received)}</Detail>
              <Detail label={t('qualityGrading.detail.processed')}>{formatVolumeFixed(stock.processed)}</Detail>
              <Detail label={t('qualityGrading.detail.reserved')}>{formatVolumeFixed(stock.reserved)}</Detail>
              <Detail label={t('qualityGrading.detail.dispatched')}>{formatVolumeFixed(stock.dispatched)}</Detail>
              {stock.isolated > 0 && <Detail label={t('qualityGrading.detail.isolated')}>{formatVolumeFixed(stock.isolated)}</Detail>}
              <Detail label={t('qualityGrading.detail.available')}>{formatVolumeFixed(calculateAvailableStock(record))}</Detail>
            </dl>
          </Section>

          <Section title={t('qualityGrading.drawer.movement')}>
            <ol className={styles.timeline}>
              {record.movements.map((movement) => (
                <li key={movement.id} className={styles.timelineItem}>
                  <p className={styles.timelineTitle}>
                    {movement.description === 'Stock received and recorded'
                      ? t('qualityGrading.history.received')
                      : movement.description.startsWith('Transferred to ')
                        ? t('qualityGrading.history.transferredTo', { destination: movement.description.slice('Transferred to '.length) })
                        : movement.description.startsWith('Quality inspection completed')
                          ? t(record.status === 'REJECTED' ? 'qualityGrading.history.completedRejected' : 'qualityGrading.history.completedGraded', {
                              grade: t(`qualityGrading.grade.${record.grade}`),
                            })
                          : movement.description}
                  </p>
                  <p className={styles.timelineMeta}>
                    {formatDateTime(movement.occurredAt)} · {movement.user === 'System' ? t('qualityGrading.history.system') : movement.user}
                  </p>
                </li>
              ))}
            </ol>
          </Section>
        </div>

        <footer className={styles.drawerFooter}>
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          {/* Recording a stock movement is FR-31, so this only links to that screen. */}
          <Link href={STOCK_MOVEMENTS_ROUTE} className={buttonClassName({ variant: 'primary' })}>
            <Glyph name="move" size={16} />
            {t('qualityGrading.drawer.recordMovement')}
          </Link>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
