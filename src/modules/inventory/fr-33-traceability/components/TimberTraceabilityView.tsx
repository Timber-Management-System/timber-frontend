'use client';

import React, { useId, useState, type FormEvent } from 'react';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';
import { useTimberTraceability } from '../hooks/useTimberTraceability';
import type { TraceableEntityType } from '../types/traceability.types';
import { openPrintableTimberReport } from '../utils/printTraceabilityPdf';
import { CUSTODY_STEP_TONE } from './status';
import styles from './TimberTraceabilityView.module.css';

type ActiveModal = 'treePreview' | 'qrScanner' | null;

export function TimberTraceabilityView() {
  const t = useT();
  const {
    searchQuery,
    setSearchQuery,
    entityType,
    setEntityType,
    activeRecord,
    loading,
    errorKey,
    notFoundQuery,
    runSearch,
    quickSelect,
    resetSearch,
  } = useTimberTraceability();

  const [modal, setModal] = useState<ActiveModal>(null);
  const qrFormId = useId();
  const [qrInput, setQrInput] = useState('QR-LOG-001');

  function handleQrSubmit(e: FormEvent) {
    e.preventDefault();
    if (!qrInput.trim()) return;
    quickSelect(qrInput.trim());
    setModal(null);
  }

  return (
    <div className={styles.container}>
      <PageHeader
        breadcrumb={[
          { label: t('traceability.breadcrumbInventory'), href: '/inventory/stock-overview' },
          { label: t('traceability.breadcrumbCurrent') },
        ]}
        title={t('traceability.title')}
        description={t('traceability.description')}
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={<Icon name="smartphone" />}
              onClick={() => {
                setQrInput(activeRecord.qrTag);
                setModal('qrScanner');
              }}
            >
              {t('traceability.scanQr')}
            </Button>
            <Button onClick={() => openPrintableTimberReport(activeRecord, 'TRACEABILITY')}>
              {t('traceability.exportPdf')}
            </Button>
          </>
        }
      />

      {/* Search & Recent Trace Records Card */}
      <div className={styles.searchCard}>
        <div className={styles.searchRow}>
          <TextField
            label={t('traceability.search.queryLabel')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('traceability.search.queryPlaceholder')}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void runSearch();
            }}
          />

          <SelectField
            label={t('traceability.search.entityTypeLabel')}
            value={entityType}
            onChange={(e) => setEntityType(e.target.value as TraceableEntityType | 'ALL')}
            options={[
              { value: 'ALL', label: t('traceability.search.typeAll') },
              { value: 'LOG', label: t('traceability.search.typeLog') },
              { value: 'BATCH', label: t('traceability.search.typeBatch') },
              { value: 'FINISHED', label: t('traceability.search.typeFinished') },
              { value: 'PERMIT', label: t('traceability.search.typePermit') },
            ]}
          />

          <div className={styles.searchActions}>
            <Button onClick={() => void runSearch()} loading={loading}>
              {t('traceability.search.traceBtn')}
            </Button>
            <Button variant="secondary" onClick={resetSearch}>
              {t('traceability.search.resetBtn')}
            </Button>
          </div>
        </div>

        <div className={styles.quickChips}>
          <span className={styles.quickLabel}>{t('traceability.search.quickPicks')}</span>
          <button
            type="button"
            className={`${styles.chipBtn} ${
              activeRecord.queryCode === 'LOG-001' ? styles.chipBtnActive : ''
            }`}
            onClick={() => quickSelect('LOG-001')}
          >
            LOG-001 (Teak Round Log)
          </button>
          <button
            type="button"
            className={`${styles.chipBtn} ${
              activeRecord.queryCode === 'FT-0102' ? styles.chipBtnActive : ''
            }`}
            onClick={() => quickSelect('FT-0102')}
          >
            FT-0102 (Teak Sawn Planks)
          </button>
          <button
            type="button"
            className={`${styles.chipBtn} ${
              activeRecord.queryCode === 'PER-010' ? styles.chipBtnActive : ''
            }`}
            onClick={() => quickSelect('PER-010')}
          >
            PER-010 (Felling Permit)
          </button>
        </div>

        {errorKey && <Callout tone="crit">{t(errorKey)}</Callout>}
        {notFoundQuery && (
          <Callout tone="warn">
            {t('traceability.search.notFound', { query: notFoundQuery })}
          </Callout>
        )}
      </div>

      {/* End-to-End Chain of Custody */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>{t('traceability.custody.heading')}</h2>
          <span className={styles.monoCode}>
            {t('traceability.custody.activeRef', {
              ref: activeRecord.queryCode,
              species: activeRecord.species,
            })}
          </span>
        </div>

        <div className={styles.custodyGrid}>
          {activeRecord.custodySteps.map((step) => (
            <div key={step.id} className={styles.custodyNode}>
              <div className={styles.nodeTop}>
                <span className={styles.nodeTitle}>
                  {t(`traceability.custody.step.${step.stepKey}`)}
                </span>
                <Badge tone={CUSTODY_STEP_TONE[step.status]}>
                  {step.status === 'COMPLETED'
                    ? t('traceability.custody.statusCompleted')
                    : step.status === 'IN_PROGRESS'
                      ? t('traceability.custody.statusInProgress')
                      : t('traceability.custody.statusPending')}
                </Badge>
              </div>
              <div className={styles.nodeRef}>{step.referenceCode}</div>
              <div className={styles.nodeMeta}>
                {step.summary}
                <br />
                {step.date}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Source Origin & Legal Compliance */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div className={styles.titleWithBadge}>
            <h2 className={styles.cardTitle}>{t('traceability.origin.heading')}</h2>
            <Badge tone="ok">{t('traceability.origin.complianceBadge')}</Badge>
          </div>
          <div className={styles.headerActions}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setModal('treePreview')}
            >
              {t('traceability.origin.viewTreeBtn')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openPrintableTimberReport(activeRecord, 'AUDIT')}
            >
              {t('traceability.origin.auditReportBtn')}
            </Button>
          </div>
        </div>

        <dl className={styles.originTwoColGrid}>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('traceability.origin.treeId')}</dt>
            <dd className={`${styles.kvValue} ${styles.monoCode}`}>{activeRecord.treeId}</dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('traceability.origin.fellingPermit')}</dt>
            <dd className={`${styles.kvValue} ${styles.monoCode}`}>
              {activeRecord.fellingPermitId}
            </dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('traceability.origin.species')}</dt>
            <dd className={styles.kvValue}>{activeRecord.species}</dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('traceability.origin.transportPermit')}</dt>
            <dd className={`${styles.kvValue} ${styles.monoCode}`}>
              {activeRecord.transportPermitId}
            </dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('traceability.origin.siteLot')}</dt>
            <dd className={styles.kvValue}>{activeRecord.siteLot}</dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('traceability.origin.officer')}</dt>
            <dd className={styles.kvValue}>{activeRecord.approvingOfficer}</dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('traceability.origin.gps')}</dt>
            <dd className={`${styles.kvValue} ${styles.monoCode}`}>
              {activeRecord.gpsCoordinates}
            </dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('traceability.origin.girth')}</dt>
            <dd className={styles.kvValue}>{activeRecord.girthAndHeight}</dd>
          </div>
        </dl>
      </div>

      {/* Lifecycle Event History (All 7 columns visible without clipping) */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>{t('traceability.timeline.heading')}</h2>
          <Badge tone="neutral">
            {t('traceability.timeline.countBadge', { count: activeRecord.events.length })}
          </Badge>
        </div>

        <DataTable caption={t('traceability.timeline.heading')} minWidth={900} pageSize={false}>
            <thead>
              <tr>
                <th scope="col">{t('traceability.timeline.col.stage')}</th>
                <th scope="col">{t('traceability.timeline.col.timestamp')}</th>
                <th scope="col">{t('traceability.timeline.col.location')}</th>
                <th scope="col">{t('traceability.timeline.col.actor')}</th>
                <th scope="col">{t('traceability.timeline.col.reference')}</th>
                <th scope="col">{t('traceability.timeline.col.volume')}</th>
                <th scope="col">Compliance</th>
              </tr>
            </thead>
            <tbody>
              {activeRecord.events.map((evt) => (
                <tr key={evt.id}>
                  <td>
                    <strong>{evt.stage}</strong>
                  </td>
                  <td className={styles.nowrap}>{evt.timestamp}</td>
                  <td>{evt.location}</td>
                  <td>{evt.actor}</td>
                  <td className={tableStyles.mono}>{evt.referenceId}</td>
                  <td>{evt.volumeDetails}</td>
                  <td className={styles.nowrap}>
                    <Badge tone={evt.complianceStatus === 'VERIFIED' ? 'ok' : 'warn'}>
                      {evt.complianceStatus === 'VERIFIED' ? 'Verified' : 'Pending'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
        </DataTable>
      </div>

      {/* Standing Tree Photo & GPS Dialog */}
      <Dialog
        open={modal === 'treePreview'}
        onClose={() => setModal(null)}
        size="md"
        eyebrow={t('traceability.dialog.eyebrow')}
        title={t('traceability.dialog.treeModalTitle')}
        description={t('traceability.dialog.treeModalDesc', {
          treeId: activeRecord.treeId,
          siteLot: activeRecord.siteLot,
        })}
        closeLabel={t('common.close')}
        footer={
          <Button variant="secondary" onClick={() => setModal(null)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className={styles.modalBody}>
          <div className={styles.treePhotoFrame}>
            <div className={styles.treePhotoBadge}>GEO-TAGGED FIELD SURVEY</div>
            <div className={styles.treePhotoMain}>
              <div className={styles.treePhotoId}>{activeRecord.treeId}</div>
              <div className={styles.treePhotoSite}>{activeRecord.siteLot}</div>
              <div className={styles.treePhotoGps}>{activeRecord.gpsCoordinates}</div>
            </div>
          </div>

          <div className={styles.gpsBanner}>
            <Icon name="mapPin" />
            <div>
              <div className={styles.monoCode}>{activeRecord.gpsCoordinates}</div>
              <div className={styles.gpsSub}>{t('traceability.dialog.gpsVerifiedNote')}</div>
            </div>
          </div>

          <dl className={styles.kvList}>
            <div className={styles.kvRow}>
              <dt className={styles.kvLabel}>{t('traceability.origin.treeId')}</dt>
              <dd className={`${styles.kvValue} ${styles.monoCode}`}>{activeRecord.treeId}</dd>
            </div>
            <div className={styles.kvRow}>
              <dt className={styles.kvLabel}>{t('traceability.dialog.speciesInfo')}</dt>
              <dd className={styles.kvValue}>{activeRecord.species}</dd>
            </div>
            <div className={styles.kvRow}>
              <dt className={styles.kvLabel}>{t('traceability.dialog.surveyDate')}</dt>
              <dd className={styles.kvValue}>{activeRecord.surveyDate}</dd>
            </div>
            <div className={styles.kvRow}>
              <dt className={styles.kvLabel}>{t('traceability.dialog.measurements')}</dt>
              <dd className={styles.kvValue}>{activeRecord.girthAndHeight}</dd>
            </div>
            <div className={styles.kvRow}>
              <dt className={styles.kvLabel}>{t('traceability.dialog.permitRef')}</dt>
              <dd className={`${styles.kvValue} ${styles.monoCode}`}>
                {activeRecord.fellingPermitId} / {activeRecord.transportPermitId}
              </dd>
            </div>
          </dl>
        </div>
      </Dialog>

      {/* Scan QR Code Dialog */}
      <Dialog
        open={modal === 'qrScanner'}
        onClose={() => setModal(null)}
        size="sm"
        eyebrow={t('traceability.dialog.eyebrow')}
        title={t('traceability.dialog.qrModalTitle')}
        description={t('traceability.dialog.qrModalDesc')}
        closeLabel={t('common.close')}
        footerStart={
          <Button variant="ghost" onClick={() => setModal(null)}>
            {t('common.cancel')}
          </Button>
        }
        footer={
          <Button type="submit" form={qrFormId}>
            {t('traceability.dialog.qrLookupBtn')}
          </Button>
        }
      >
        <form id={qrFormId} onSubmit={handleQrSubmit} className={styles.modalBody}>
          <TextField
            label={t('traceability.dialog.qrInputLabel')}
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder={t('traceability.dialog.qrInputPlaceholder')}
            autoFocus
            required
          />
        </form>
      </Dialog>
    </div>
  );
}



