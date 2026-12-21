
'use client';

import React, { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import {
  createStockTakeSession,
  fetchStockTakeLocations,
  fetchStockTakeSessions,
  INITIAL_SESSIONS,
} from '../api/stockTake.api';
import { useStockTakeAlerts } from '../hooks/useStockTakeAlerts';
import type {
  ReconciliationPayload,
  StockTakeRecord,
  StockTakeSessionOption,
} from '../types/stockTake.types';
import { ReconcileDrawer } from './ReconcileDrawer';
import { STOCK_TAKE_STATUS_TONE } from './status';
import styles from './StockTakeAlertsView.module.css';

const AREA: Area = 'inventory';
const MOBILE_PAGE_SIZE = 5;
const DESKTOP_PAGE_SIZE = 10;

type ActiveModal =
  | { kind: 'reconcile'; record: StockTakeRecord }
  | { kind: 'reject'; record: StockTakeRecord }
  | { kind: 'newSession' }
  | { kind: 'thresholds' }
  | { kind: 'createPo'; record: StockTakeRecord }
  | null;

export function StockTakeAlertsView() {
  const t = useT();
  const canCreate = usePermission(AREA, 'C');
  const canUpdate = usePermission(AREA, 'U');
  const canApprove = usePermission(AREA, 'A');

  const {
    records,
    allRecords,
    loading,
    error,
    activeTab,
    setActiveTab,
    sessionFilter,
    setSessionFilter,
    locationFilter,
    setLocationFilter,
    speciesFilter,
    setSpeciesFilter,
    statusFilter,
    setStatusFilter,
    resetFilters,
    handleApprove,
    handleReject,
    updateThreshold,
  } = useStockTakeAlerts();

  const [sessions, setSessions] = useState<StockTakeSessionOption[]>(USE_MOCK_API ? INITIAL_SESSIONS : []);
  // Backend: locations for a new session (value = location id).
  const [locationOptions, setLocationOptions] = useState<{ value: string; label: string }[]>([]);
  const sessionLabel = (s: StockTakeSessionOption | undefined) => s?.sessionNo ?? s?.id ?? '';
  const [modal, setModal] = useState<ActiveModal>(null);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Responsive pagination state
  const [isMobile, setIsMobile] = useState(false);
  const [paginationState, setPaginationState] = useState({ page: 1, key: '' });

  // Searchable Session Dropdown state
  const [sessionDropdownOpen, setSessionDropdownOpen] = useState(false);
  const [sessionSearchText, setSessionSearchText] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // New Session Modal fields
  const newSessionFormId = useId();
  const [newSessionArea, setNewSessionArea] = useState(USE_MOCK_API ? 'Yard A & Finished Shed' : '');
  const [newSessionDate, setNewSessionDate] = useState(
    USE_MOCK_API ? '27 Nov 2026' : new Date().toISOString().slice(0, 10),
  );

  useEffect(() => {
    if (USE_MOCK_API) return;
    let cancelled = false;
    void fetchStockTakeSessions()
      .then((list) => {
        if (cancelled) return;
        setSessions(list);
        if (list.length > 0 && !list.some((s) => s.id === sessionFilter)) setSessionFilter(list[0].id);
      })
      .catch(() => undefined);
    void fetchStockTakeLocations()
      .then((list) => {
        if (cancelled) return;
        setLocationOptions(list);
        setNewSessionArea((current) => current || list[0]?.value || '');
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // Load once; sessionFilter is only read to keep a valid selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [newSessionAssignee, setNewSessionAssignee] = useState('Dilini Fernando');

  // Threshold Modal state
  const thresholdFormId = useId();
  const [thresholdDrafts, setThresholdDrafts] = useState<Record<string, string>>({});

  // Create PO Modal state
  const poFormId = useId();
  const [poQuantity, setPoQuantity] = useState('15.00');
  const [poSupplier, setPoSupplier] = useState('State Timber Corporation');

  useEffect(() => {
    const media = window.matchMedia('(max-width: 768px)');
    const syncViewport = () => setIsMobile(media.matches);
    syncViewport();
    media.addEventListener('change', syncViewport);
    return () => media.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setSessionDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredSessions = sessions.filter((s) => {
    const q = sessionSearchText.trim().toLowerCase();
    if (!q) return true;
    return (
      sessionLabel(s).toLowerCase().includes(q) ||
      s.date.toLowerCase().includes(q) ||
      s.area.toLowerCase().includes(q)
    );
  });

  const activeSessionObj =
    sessions.find((s) => s.id === sessionFilter) ??
    sessions[0] ??
    ({ id: '', date: '', area: '', status: 'Active' } satisfies StockTakeSessionOption);

  const lowStockCount = allRecords.filter((r) => r.status === 'LOW_STOCK').length;
  const varianceCount = allRecords.filter(
    (r) => r.status === 'VARIANCE' || r.status === 'PENDING_APPROVAL'
  ).length;
  const activeSessionCount = sessions.filter((s) => s.status === 'Active').length;

  // Filter rows based on selected tab: Low-Stock Alerts vs Full Stock Take & Reconciliation
  const displayedRecords =
    activeTab === 'ALERTS'
      ? records.filter((r) => r.status === 'LOW_STOCK' || r.status === 'VARIANCE')
      : records;

  // Keep pagination on page 1 whenever filters, tab, or viewport mode changes.
  const paginationKey = JSON.stringify([
    activeTab,
    sessionFilter,
    locationFilter,
    speciesFilter,
    statusFilter,
    isMobile,
  ]);
  const currentPage = paginationState.key === paginationKey ? paginationState.page : 1;

  const pageSize = isMobile ? MOBILE_PAGE_SIZE : DESKTOP_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(displayedRecords.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedRecords = displayedRecords.slice(startIndex, startIndex + pageSize);

  const renderRowAction = (row: StockTakeRecord) => {
    if (row.status === 'VARIANCE') {
      return (
        <Button
          variant="secondary"
          size="sm"
          className={styles.actionBtn}
          onClick={() => setModal({ kind: 'reconcile', record: row })}
        >
          {canApprove ? t('stockTake.action.reconcile') : t('stockTake.action.view')}
        </Button>
      );
    }

    if (row.status === 'LOW_STOCK') {
      return (
        <Button
          variant="secondary"
          size="sm"
          className={styles.actionBtn}
          onClick={() => {
            if (canCreate) {
              setPoQuantity(
                Math.max(5, row.minThresholdM3 * 1.5 - row.physicalVolumeM3).toFixed(2)
              );
              setModal({ kind: 'createPo', record: row });
            } else {
              setModal({ kind: 'reconcile', record: row });
            }
          }}
        >
          {canCreate ? t('stockTake.action.createPo') : t('stockTake.action.view')}
        </Button>
      );
    }

    return (
      <Button
        variant="secondary"
        size="sm"
        className={styles.viewActionBtn}
        onClick={() => setModal({ kind: 'reconcile', record: row })}
      >
        {t('stockTake.action.view')}
      </Button>
    );
  };

  const handleExportCsv = () => {
    const headers = [
      t('stockTake.filter.session'),
      t('stockTake.col.itemCode'),
      t('stockTake.col.speciesSize'),
      t('stockTake.col.grade'),
      t('stockTake.col.location'),
      t('stockTake.col.systemVol'),
      t('stockTake.col.physicalVol'),
      t('stockTake.col.variance'),
      t('stockTake.col.threshold'),
      t('stockTake.col.status'),
      t('stockTake.field.countedBy'),
      t('stockTake.dialog.sessionDate'),
      t('stockTake.dialog.auditNote'),
    ];

    const escapeCsvCell = (value: string | number) => {
      const str = String(value ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = displayedRecords.map((row) => [
      row.sessionId,
      row.itemCode,
      row.speciesAndSize,
      row.grade,
      row.location,
      row.systemVolumeM3.toFixed(2),
      row.physicalVolumeM3.toFixed(2),
      row.varianceM3.toFixed(2),
      row.minThresholdM3.toFixed(2),
      t(`stockTake.status.${row.status}`),
      row.countedBy,
      row.countedAt,
      row.decisionReason ?? '-',
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `TimberTrack-StockTake-${sessionLabel(activeSessionObj)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const onApproveRecord = async (
    record: StockTakeRecord,
    payload: ReconciliationPayload
  ) => {
    await handleApprove(record, payload);
    setFeedbackMsg(t('stockTake.msg.reconciled', { ref: record.id }));
  };

  const onConfirmReject = async (record: StockTakeRecord, reason: string) => {
    await handleReject(record, reason);
    setFeedbackMsg(t('stockTake.msg.rejected', { ref: record.id }));
  };

  const openThresholdModal = () => {
    const initial: Record<string, string> = {};
    allRecords.forEach((r) => {
      initial[r.itemCode] = r.minThresholdM3.toFixed(2);
    });
    setThresholdDrafts(initial);
    setModal({ kind: 'thresholds' });
  };

  function handleSaveThresholds(e: FormEvent) {
    e.preventDefault();
    Object.entries(thresholdDrafts).forEach(([code, val]) => {
      const parsed = Number(val);
      if (!Number.isNaN(parsed) && parsed >= 0) {
        updateThreshold(code, parsed);
      }
    });
    setModal(null);
    setFeedbackMsg(t('stockTake.msg.thresholdsSaved'));
  }

  async function handleCreateSession(e: FormEvent) {
    e.preventDefault();
    if (!USE_MOCK_API) {
      try {
        const created = await createStockTakeSession(newSessionArea, newSessionDate);
        setSessions((prev) => [created, ...prev]);
        setSessionFilter(created.id);
        setModal(null);
        setFeedbackMsg(t('stockTake.msg.sessionCreated', { id: sessionLabel(created) }));
      } catch {
        setFeedbackMsg(t('common.saveError'));
      }
      return;
    }
    const nextNumber = String(sessions.length + 10).padStart(3, '0');
    const newId = `ST-2026-${nextNumber}`;
    const created: StockTakeSessionOption = {
      id: newId,
      date: newSessionDate || '27 Nov 2026',
      area: newSessionArea || 'Yard A',
      status: 'Active',
    };
    setSessions((prev) => [created, ...prev]);
    setSessionFilter(newId);
    setModal(null);
    setFeedbackMsg(t('stockTake.msg.sessionCreated', { id: newId }));
  }

  function handleSubmitPo(e: FormEvent) {
    e.preventDefault();
    if (modal?.kind !== 'createPo') return;
    const code = modal.record.itemCode;
    setModal(null);
    setFeedbackMsg(t('stockTake.msg.poSubmitted', { code }));
  }

  return (
    <div className={styles.container}>
      <PageHeader
        breadcrumb={[
          { label: t('stockTake.breadcrumbInventory'), href: '/inventory/stock-overview' },
          { label: t('stockTake.breadcrumbCurrent') },
        ]}
        title={t('stockTake.title')}
        description={t('stockTake.description')}
        actions={
          <>
            {canUpdate && (
              <Button variant="secondary" onClick={openThresholdModal}>
                {t('stockTake.configureThresholds')}
              </Button>
            )}
            {canCreate && (
              <Button
                leftIcon={<Icon name="plus" />}
                onClick={() => setModal({ kind: 'newSession' })}
              >
                {t('stockTake.newStockTake')}
              </Button>
            )}
          </>
        }
      />

      <div aria-live="polite">
        {feedbackMsg && <Callout tone="ok">{feedbackMsg}</Callout>}
      </div>

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>{t('stockTake.kpi.lowStock')}</div>
          <div className={styles.kpiValue}>
            {t('stockTake.kpi.lowStockValue', { count: lowStockCount })}
          </div>
          <div className={styles.kpiHint}>{t('stockTake.kpi.lowStockHint')}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>{t('stockTake.kpi.activeSessions')}</div>
          <div className={styles.kpiValue}>
            {t('stockTake.kpi.activeSessionsValue', { count: activeSessionCount })}
          </div>
          <div className={styles.kpiHint}>{t('stockTake.kpi.activeSessionsHint')}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>{t('stockTake.kpi.pendingRecon')}</div>
          <div className={styles.kpiValue}>
            {t('stockTake.kpi.pendingReconValue', { count: varianceCount })}
          </div>
          <div className={styles.kpiHint}>{t('stockTake.kpi.pendingReconHint')}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>{t('stockTake.kpi.lastReconciled')}</div>
          <div className={styles.kpiValue}>{t('stockTake.kpi.lastReconciledValue')}</div>
          <div className={styles.kpiHint}>{t('stockTake.kpi.lastReconciledHint')}</div>
        </div>
      </div>

      <div className={styles.tabBar}>
        <div className={styles.tabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ALERTS'}
            className={`${styles.tabBtn} ${activeTab === 'ALERTS' ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab('ALERTS')}
          >
            {t('stockTake.tab.alerts', { count: lowStockCount })}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'STOCK_TAKE'}
            className={`${styles.tabBtn} ${
              activeTab === 'STOCK_TAKE' ? styles.tabBtnActive : ''
            }`}
            onClick={() => setActiveTab('STOCK_TAKE')}
          >
            {t('stockTake.tab.stockTake')}
          </button>
        </div>
        <Button variant="secondary" size="sm" onClick={handleExportCsv}>
          {t('stockTake.exportCsv')}
        </Button>
      </div>

      <div className={styles.filterCard}>
        <div className={styles.fieldGroup} ref={dropdownRef}>
          <label className={styles.label}>{t('stockTake.filter.session')}</label>
          <div className={styles.comboboxWrapper}>
            <button
              type="button"
              className={styles.comboboxTrigger}
              aria-expanded={sessionDropdownOpen}
              onClick={() => {
                setSessionDropdownOpen((prev) => !prev);
                setSessionSearchText('');
              }}
            >
              <span className={styles.comboboxValueText}>
                <strong className={styles.monoCode}>{sessionLabel(activeSessionObj)}</strong> (
                {activeSessionObj.date})
              </span>
              <Icon name="chevronDown" />
            </button>

            {sessionDropdownOpen && (
              <div className={styles.comboboxMenu} role="listbox">
                <input
                  type="text"
                  autoFocus
                  className={styles.comboboxSearchInput}
                  placeholder={t('stockTake.filter.sessionSearchPlaceholder')}
                  value={sessionSearchText}
                  onChange={(e) => setSessionSearchText(e.target.value)}
                />
                <div className={styles.comboboxList}>
                  {filteredSessions.length === 0 ? (
                    <div className={styles.comboboxEmpty}>
                      {t('stockTake.filter.noSessions')}
                    </div>
                  ) : (
                    filteredSessions.map((session) => (
                      <button
                        key={session.id}
                        type="button"
                        role="option"
                        aria-selected={session.id === sessionFilter}
                        className={`${styles.comboboxOption} ${
                          session.id === sessionFilter ? styles.comboboxOptionActive : ''
                        }`}
                        onClick={() => {
                          setSessionFilter(session.id);
                          setSessionDropdownOpen(false);
                          setSessionSearchText('');
                        }}
                      >
                        <span className={styles.comboboxOptionTitle}>
                          {sessionLabel(session)} - {session.date}
                        </span>
                        <span className={styles.comboboxOptionSub}>
                          {session.area} • {session.status}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <SelectField
          label={t('stockTake.filter.location')}
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          options={[
            { value: 'ALL', label: t('stockTake.filter.allLocations') },
            { value: 'Yard A', label: 'Yard A' },
            { value: 'Yard B', label: 'Yard B' },
            { value: 'Rack 12', label: 'Rack 12' },
            { value: 'Rack 17', label: 'Rack 17' },
            { value: 'Rack 18', label: 'Rack 18' },
            { value: 'Sawmill', label: 'Sawmill' },
          ]}
        />

        <SelectField
          label={t('stockTake.filter.species')}
          value={speciesFilter}
          onChange={(e) => setSpeciesFilter(e.target.value)}
          options={[
            { value: 'ALL', label: t('stockTake.filter.allSpecies') },
            { value: 'Teak', label: 'Teak' },
            { value: 'Mahogany', label: 'Mahogany' },
            { value: 'Jak', label: 'Jak' },
          ]}
        />

        <SelectField
          label={t('stockTake.filter.status')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { value: 'ALL', label: t('stockTake.filter.allStatuses') },
            { value: 'LOW_STOCK', label: t('stockTake.status.LOW_STOCK') },
            { value: 'VARIANCE', label: t('stockTake.status.VARIANCE') },
            { value: 'MATCHED', label: t('stockTake.status.MATCHED') },
            { value: 'PENDING_APPROVAL', label: t('stockTake.status.PENDING_APPROVAL') },
          ]}
        />

        <div className={styles.filterBtns}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              resetFilters();
              setSessionFilter('ST-2026-014');
            }}
          >
            {t('stockTake.filter.reset')}
          </Button>
        </div>
      </div>

      <div className={styles.tableArea}>
        {loading && <p className={styles.emptyText}>{t('common.loading')}</p>}
        {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}
        {!loading && !error && (
          <>
            {/* Desktop Table View */}
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t('stockTake.col.itemCode')}</th>
                    <th scope="col">{t('stockTake.col.speciesSize')}</th>
                    <th scope="col">{t('stockTake.col.grade')}</th>
                    <th scope="col">{t('stockTake.col.location')}</th>
                    <th scope="col">{t('stockTake.col.systemVol')}</th>
                    <th scope="col">{t('stockTake.col.physicalVol')}</th>
                    <th scope="col">{t('stockTake.col.variance')}</th>
                    <th scope="col">{t('stockTake.col.threshold')}</th>
                    <th scope="col">{t('stockTake.col.status')}</th>
                    <th scope="col">{t('stockTake.col.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRecords.map((row) => (
                    <tr key={row.id}>
                      <td className={styles.monoCode}>{row.itemCode}</td>
                      <td>{row.speciesAndSize}</td>
                      <td className={styles.nowrap}>{row.grade}</td>
                      <td className={styles.nowrap}>{row.location}</td>
                      <td className={styles.monoCode}>{row.systemVolumeM3.toFixed(2)}</td>
                      <td className={styles.monoCode}>{row.physicalVolumeM3.toFixed(2)}</td>
                      <td className={styles.monoCode}>{row.varianceM3.toFixed(2)}</td>
                      <td className={styles.nowrap}>Min: {row.minThresholdM3.toFixed(2)}</td>
                      <td className={styles.nowrap}>
                        <Badge tone={STOCK_TAKE_STATUS_TONE[row.status]}>
                          {t(`stockTake.status.${row.status}`)}
                        </Badge>
                      </td>
                      <td className={styles.nowrap}>{renderRowAction(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List View (5 items per page, no horizontal scroll) */}
            <div className={styles.mobileCardList}>
              {paginatedRecords.map((row) => (
                <article key={row.id} className={styles.mobileItemCard}>
                  <div className={styles.mobileCardHeader}>
                    <span className={styles.mobileCardEyebrow}>{t('stockTake.col.speciesSize')}</span>
                    <div className={styles.mobileCardTitle}>{row.speciesAndSize}</div>
                    <div className={styles.mobileCardSubCode}>{row.itemCode}</div>
                  </div>

                  <div className={styles.mobileCardGrid}>
                    <div className={styles.mobileField}>
                      <span className={styles.mobileFieldLabel}>{t('stockTake.col.location')}</span>
                      <span className={styles.mobileFieldValue}>{row.location}</span>
                    </div>
                    <div className={styles.mobileField}>
                      <span className={styles.mobileFieldLabel}>{t('stockTake.col.grade')}</span>
                      <span className={styles.mobileFieldValue}>{row.grade}</span>
                    </div>
                    <div className={styles.mobileField}>
                      <span className={styles.mobileFieldLabel}>{t('stockTake.col.systemVol')}</span>
                      <span className={styles.mobileFieldMono}>
                        {row.systemVolumeM3.toFixed(2)} m³
                      </span>
                    </div>
                    <div className={styles.mobileField}>
                      <span className={styles.mobileFieldLabel}>
                        {t('stockTake.col.physicalVol')}
                      </span>
                      <span className={styles.mobileFieldMono}>
                        {row.physicalVolumeM3.toFixed(2)} m³
                      </span>
                    </div>
                    <div className={styles.mobileField}>
                      <span className={styles.mobileFieldLabel}>{t('stockTake.col.variance')}</span>
                      <span className={styles.mobileFieldMono}>
                        {row.varianceM3.toFixed(2)} m³
                      </span>
                    </div>
                    <div className={styles.mobileField}>
                      <span className={styles.mobileFieldLabel}>{t('stockTake.col.threshold')}</span>
                      <span className={styles.mobileFieldMono}>
                        Min: {row.minThresholdM3.toFixed(2)}
                      </span>
                    </div>
                    <div className={styles.mobileField}>
                      <span className={styles.mobileFieldLabel}>{t('stockTake.col.status')}</span>
                      <div>
                        <Badge tone={STOCK_TAKE_STATUS_TONE[row.status]}>
                          {t(`stockTake.status.${row.status}`)}
                        </Badge>
                      </div>
                    </div>
                    <div className={styles.mobileField}>
                      <span className={styles.mobileFieldLabel}>{t('stockTake.field.countedBy')}</span>
                      <span className={styles.mobileFieldValue}>{row.countedBy}</span>
                    </div>
                  </div>

                  <div className={styles.mobileCardAction}>
                    <span className={styles.mobileFieldLabel}>{t('stockTake.col.action')}</span>
                    <div>{renderRowAction(row)}</div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        <div className={styles.tableFooter}>
          <span>
            {t('stockTake.footer.showing', {
              count: paginatedRecords.length,
              total: displayedRecords.length,
            })}
          </span>
          <div className={styles.pagination}>
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() =>
                setPaginationState({ page: Math.max(1, safePage - 1), key: paginationKey })
              }
            >
              {t('stockTake.footer.prev')}
            </Button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <Button
                key={pageNum}
                variant={pageNum === safePage ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setPaginationState({ page: pageNum, key: paginationKey })}
              >
                {pageNum}
              </Button>
            ))}
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() =>
                setPaginationState({ page: Math.min(totalPages, safePage + 1), key: paginationKey })
              }
            >
              {t('stockTake.footer.next')}
            </Button>
          </div>
        </div>
      </div>

      <ReconcileDrawer
        record={modal?.kind === 'reconcile' ? modal.record : null}
        canApprove={canApprove}
        onClose={() => setModal(null)}
        onApprove={onApproveRecord}
        onRequestReject={(rec) => setModal({ kind: 'reject', record: rec })}
      />

      {modal?.kind === 'reject' && (
        <ConfirmDialog
          open
          onClose={() => setModal(null)}
          title={t('stockTake.dialog.rejectTitle', { ref: modal.record.id })}
          description={t('stockTake.dialog.rejectDescription')}
          confirmLabel={t('stockTake.dialog.rejectBtn')}
          tone="danger"
          reason={{ label: t('stockTake.dialog.rejectReasonLabel'), required: true }}
          onConfirm={(reason) => onConfirmReject(modal.record, reason)}
        />
      )}

      <Dialog
        open={modal?.kind === 'newSession'}
        onClose={() => setModal(null)}
        size="sm"
        eyebrow={t('stockTake.dialog.eyebrow')}
        title={t('stockTake.dialog.newSessionTitle')}
        description={t('stockTake.dialog.newSessionDesc')}
        closeLabel={t('common.close')}
        footerStart={
          <Button variant="ghost" onClick={() => setModal(null)}>
            {t('common.cancel')}
          </Button>
        }
        footer={
          <Button type="submit" form={newSessionFormId}>
            {t('stockTake.dialog.startSessionBtn')}
          </Button>
        }
      >
        <form id={newSessionFormId} onSubmit={handleCreateSession} className={styles.dialogForm}>
          <SelectField
            label={t('stockTake.dialog.sessionArea')}
            value={newSessionArea}
            onChange={(e) => setNewSessionArea(e.target.value)}
            options={
              USE_MOCK_API
                ? [
                    { value: 'Yard A & Finished Shed', label: 'Yard A & Finished Shed' },
                    { value: 'Yard B Round Logs', label: 'Yard B Round Logs' },
                    { value: 'Sawmill WIP Zone', label: 'Sawmill WIP Zone' },
                    { value: 'All Locations', label: 'All Locations' },
                  ]
                : locationOptions
            }
          />
          <TextField
            label={t('stockTake.dialog.sessionDate')}
            type={USE_MOCK_API ? 'text' : 'date'}
            value={newSessionDate}
            onChange={(e) => setNewSessionDate(e.target.value)}
            required
          />
          <TextField
            label={t('stockTake.dialog.sessionAssignee')}
            value={newSessionAssignee}
            onChange={(e) => setNewSessionAssignee(e.target.value)}
            required
          />
        </form>
      </Dialog>

      <Dialog
        open={modal?.kind === 'thresholds'}
        onClose={() => setModal(null)}
        size="md"
        eyebrow={t('stockTake.dialog.eyebrow')}
        title={t('stockTake.dialog.thresholdModalTitle')}
        description={t('stockTake.dialog.thresholdModalDesc')}
        closeLabel={t('common.close')}
        footerStart={
          <Button variant="ghost" onClick={() => setModal(null)}>
            {t('common.cancel')}
          </Button>
        }
        footer={
          <Button type="submit" form={thresholdFormId}>
            {t('stockTake.dialog.saveThresholdsBtn')}
          </Button>
        }
      >
        <form id={thresholdFormId} onSubmit={handleSaveThresholds} className={styles.dialogForm}>
          {allRecords.map((row) => (
            <div key={row.itemCode} className={styles.thresholdEditRow}>
              <div>
                <div className={styles.monoCode}>{row.itemCode}</div>
                <div className={styles.kpiHint}>{row.speciesAndSize}</div>
              </div>
              <TextField
                label={t('stockTake.col.threshold')}
                type="number"
                step="0.5"
                min="0"
                value={thresholdDrafts[row.itemCode] ?? row.minThresholdM3.toFixed(2)}
                onChange={(e) =>
                  setThresholdDrafts((prev) => ({
                    ...prev,
                    [row.itemCode]: e.target.value,
                  }))
                }
              />
            </div>
          ))}
        </form>
      </Dialog>

      {modal?.kind === 'createPo' && (
        <Dialog
          open
          onClose={() => setModal(null)}
          size="sm"
          eyebrow={t('stockTake.dialog.eyebrow')}
          title={t('stockTake.dialog.poTitle')}
          description={t('stockTake.dialog.poDesc')}
          closeLabel={t('common.close')}
          footerStart={
            <Button variant="ghost" onClick={() => setModal(null)}>
              {t('common.cancel')}
            </Button>
          }
          footer={
            <Button type="submit" form={poFormId}>
              {t('stockTake.dialog.submitPoBtn')}
            </Button>
          }
        >
          <form id={poFormId} onSubmit={handleSubmitPo} className={styles.dialogForm}>
            <TextField
              label={t('stockTake.field.itemCode')}
              value={`${modal.record.itemCode} - ${modal.record.speciesAndSize}`}
              readOnly
            />
            <TextField
              label={t('stockTake.dialog.poQtyLabel')}
              type="number"
              step="0.5"
              min="1"
              value={poQuantity}
              onChange={(e) => setPoQuantity(e.target.value)}
              required
            />
            <SelectField
              label={t('stockTake.dialog.poSupplierLabel')}
              value={poSupplier}
              onChange={(e) => setPoSupplier(e.target.value)}
              options={[
                { value: 'State Timber Corporation', label: 'State Timber Corporation' },
                { value: 'Sabaragamuwa Plantation Ltd', label: 'Sabaragamuwa Plantation Ltd' },
                { value: 'Central Forestry Suppliers', label: 'Central Forestry Suppliers' },
              ]}
            />
          </form>
        </Dialog>
      )}
    </div>
  );
}
