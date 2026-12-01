'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { useQualityInspections, type ActionOutcome } from '../hooks/useQualityInspections';
import { PAGE_SIZE_OPTIONS } from '../utils/inspection-options';
import { InspectionDetailsDrawer } from './InspectionDetailsDrawer';
import { InspectionFilters } from './InspectionFilters';
import { InspectionPagination } from './InspectionPagination';
import { InspectionStats } from './InspectionStats';
import { InspectionTable } from './InspectionTable';
import { InspectionToast, type ToastMessage } from './InspectionToast';
import { NewInspectionModal } from './NewInspectionModal';

import styles from '../styles/quality-grading.module.css';

/**
 * FR-28 Quality grading & inspection – the page. Frontend only: all data is mock data held in
 * React state for this session.
 */
export function QualityGradingDashboard() {
  const inspections = useQualityInspections();
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastId = useRef(0);

  const notify = useCallback((outcome: ActionOutcome) => {
    toastId.current += 1;
    setToast({ id: toastId.current, tone: outcome.ok ? 'success' : 'error', message: outcome.message });
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  const { wizard } = inspections;

  return (
    <section className={styles.page} aria-labelledby="qi-title">
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <ol>
          <li>
            <Link href="/dashboard">Home</Link>
          </li>
          <li>Production</li>
          <li aria-current="page">Quality Inspection</li>
        </ol>
      </nav>

      <header className={styles.head}>
        <div>
          <h1 id="qi-title" className={styles.title}>
            Quality Inspection
          </h1>
          <p className={styles.subtitle}>Inspect, grade and manage timber quality records.</p>
        </div>
        <Button leftIcon={<Icon name="plus" />} onClick={inspections.openNewInspection} disabled={inspections.loading}>
          New Inspection
        </Button>
      </header>

      <InspectionStats stats={inspections.stats} loading={inspections.loading} />

      <InspectionFilters
        values={inspections.pendingFilters}
        speciesOptions={inspections.speciesOptions}
        onChange={inspections.setPendingFilter}
        onApply={inspections.applyFilters}
        onReset={inspections.resetFilters}
      />

      <div className={styles.tableCard}>
        <InspectionTable
          records={inspections.visibleRecords}
          loading={inspections.loading}
          loadError={inspections.loadError}
          hasActiveFilters={inspections.hasActiveFilters}
          onRetry={inspections.retryLoad}
          onResetFilters={inspections.resetFilters}
          onView={inspections.openDetails}
          onEdit={inspections.openEdit}
          onInspect={inspections.openInspect}
        />
        {!inspections.loading && !inspections.loadError && (
          <InspectionPagination
            page={inspections.page}
            pageCount={inspections.pageCount}
            pageSize={inspections.pageSize}
            total={inspections.totalRecords}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            onPageChange={inspections.setPage}
            onPageSizeChange={inspections.setPageSize}
          />
        )}
      </div>

      {inspections.selectedRecord && (
        <InspectionDetailsDrawer record={inspections.selectedRecord} onClose={inspections.closeDetails} />
      )}

      {wizard && (
        <NewInspectionModal
          wizard={wizard}
          dirty={inspections.wizardDirty}
          masterData={inspections.masterData}
          batchOptions={inspections.batchOptions}
          onChange={inspections.updateForm}
          onNext={inspections.goNext}
          onBack={inspections.goBack}
          onCancel={inspections.closeWizard}
          onSaveDraft={() => void inspections.saveDraft().then(notify)}
          onSubmit={() => void inspections.submit().then(notify)}
        />
      )}

      <InspectionToast toast={toast} onDismiss={dismissToast} />
    </section>
  );
}
