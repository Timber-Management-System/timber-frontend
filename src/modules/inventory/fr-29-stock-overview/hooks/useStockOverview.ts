'use client';

/**
 * State for the FR-29 Stock Overview screen. In mock mode everything lives in client state and resets on
 * refresh; otherwise it is read from and written to the backend. Rendering stays in the components.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { errorText } from '@/shared/hooks/useRecord';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import { recordLedger } from '@/shared/lib/inventory-stock';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import { initialSnapshot, loadLiveSnapshot } from '../api/stock-overview.api';
import type {
  AdjustmentField,
  MovementField,
  StockAdjustment,
  StockAdjustmentFormValues,
  StockCategory,
  StockDetails,
  StockFilters,
  StockMovement,
  StockMovementFormValues,
  StockMovementHistory,
  StockRecord,
  ToastMessage,
  ValidationErrors,
} from '../types';
import {
  applyCategory,
  applyFilters,
  calculateStats,
  countFilters,
  DEFAULT_FILTERS,
  exportFileName,
  formatQuantity,
  formatVolume,
  generateCsv,
  getSpeciesOptions,
  getStockInformation,
  hasErrors,
  nowTimestamp,
  parseQuantity,
  parseVolume,
  round2,
  validateAdjustment,
  validateMovement,
} from '../utils/stock-helpers';

export const PAGE_SIZE = 6;
/** Mock signed-in user (no authentication in this stage). */
const CURRENT_USER = 'Yard Manager';

interface DialogState {
  open: boolean;
  /** Item to preselect when the dialog opens. */
  itemId: string;
}

const CLOSED: DialogState = { open: false, itemId: '' };

function downloadCsv(content: string, fileName: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function useStockOverview() {
  const t = useT();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const { locations, traceability } = snapshot;

  const [records, setRecords] = useState<StockRecord[]>(snapshot.records);
  const [history, setHistory] = useState<Record<string, StockMovementHistory[]>>(snapshot.history);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);
  const saving = useRef(false);

  /** Applied filters (search is live) and the draft the select boxes edit until "Apply Filters". */
  const [filters, setFilters] = useState<StockFilters>(DEFAULT_FILTERS);
  const [draft, setDraft] = useState<StockFilters>(DEFAULT_FILTERS);
  const [category, setCategoryState] = useState<StockCategory>('ALL');
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [movementDialog, setMovementDialog] = useState<DialogState>(CLOSED);
  const [adjustmentDialog, setAdjustmentDialog] = useState<DialogState>(CLOSED);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  /* ---------- Derived data ---------- */

  const stats = useMemo(() => calculateStats(records), [records]);
  const speciesOptions = useMemo(() => getSpeciesOptions(records), [records]);

  const filtered = useMemo(() => applyFilters(records, filters), [records, filters]);
  const categoryCounts = useMemo(
    () => ({
      ALL: filtered.length,
      RAW_LOG: applyCategory(filtered, 'RAW_LOG').length,
      WORK_IN_PROGRESS: applyCategory(filtered, 'WORK_IN_PROGRESS').length,
      FINISHED_TIMBER: applyCategory(filtered, 'FINISHED_TIMBER').length,
    }),
    [filtered],
  );
  const visible = useMemo(() => applyCategory(filtered, category), [filtered, category]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRecords = useMemo(
    () => visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [visible, currentPage],
  );
  const rangeStart = visible.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, visible.length);

  const locationName = useMemo(() => new Map(locations.map((l) => [l.id, l.name])), [locations]);

  const selectedDetails = useMemo<StockDetails | null>(() => {
    const record = records.find((r) => r.id === selectedId);
    if (!record) return null;
    return {
      record,
      location: locations.find((l) => l.id === record.locationId) ?? null,
      traceability: traceability[record.id] ?? {
        originalTreeId: null,
        permitId: null,
        logId: null,
        productionOrder: null,
        qualityInspection: 'Pending',
      },
      information: snapshot.information[record.id] ?? getStockInformation(record),
      history: history[record.id] ?? [],
      pendingAdjustments: adjustments.filter((a) => a.itemId === record.id && a.status === 'PENDING_APPROVAL'),
    };
  }, [records, selectedId, locations, traceability, history, adjustments, snapshot.information]);

  /* ---------- Toast ---------- */

  const showToast = useCallback((tone: ToastMessage['tone'], text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  /* ---------- Backend ---------- */

  const reload = useCallback(
    () =>
      loadLiveSnapshot().then(
        (next) => {
          setSnapshot(next);
          setRecords(next.records);
          setHistory(next.history);
          setAdjustments(next.adjustments);
        },
        (error: unknown) => showToast('error', errorText(error)),
      ),
    [showToast],
  );

  useEffect(() => {
    if (!USE_MOCK_API) void reload();
  }, [reload]);

  /** Sends one change, then reloads. The dialog stays open when the server refuses it. */
  const send = useCallback(
    async (action: () => Promise<string>, close: () => void) => {
      if (saving.current) return;
      saving.current = true;
      try {
        const message = await action();
        await reload();
        close();
        showToast('success', message);
      } catch (error) {
        showToast('error', errorText(error));
      } finally {
        saving.current = false;
      }
    },
    [reload, showToast],
  );

  /* ---------- Filters, tabs, pagination ---------- */

  const setSearch = useCallback((search: string) => {
    setFilters((current) => ({ ...current, search }));
    setPage(1);
  }, []);

  const updateDraft = useCallback(<K extends keyof StockFilters>(key: K, value: StockFilters[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  }, []);

  /** Applies the select boxes. Search is already live, so it is kept as typed. */
  const applyDraft = useCallback(() => {
    setFilters((current) => ({ ...draft, search: current.search }));
    setPage(1);
  }, [draft]);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setDraft(DEFAULT_FILTERS);
    setPage(1);
  }, []);

  const setCategory = useCallback((next: StockCategory) => {
    setCategoryState(next);
    setPage(1);
  }, []);

  const goToPage = useCallback((next: number) => setPage(Math.min(Math.max(1, next), totalPages)), [totalPages]);

  /** True when the select boxes differ from what is applied (Apply Filters has something to do). */
  const hasPendingFilterChanges =
    draft.type !== filters.type ||
    draft.species !== filters.species ||
    draft.grade !== filters.grade ||
    draft.locationId !== filters.locationId ||
    draft.status !== filters.status;

  /* ---------- Drawer & dialogs ---------- */

  const openDetails = useCallback((id: string) => setSelectedId(id), []);
  const closeDetails = useCallback(() => setSelectedId(null), []);

  const openMovement = useCallback((itemId = '') => setMovementDialog({ open: true, itemId }), []);
  const closeMovement = useCallback(() => setMovementDialog(CLOSED), []);
  const openAdjustment = useCallback((itemId = '') => setAdjustmentDialog({ open: true, itemId }), []);
  const closeAdjustment = useCallback(() => setAdjustmentDialog(CLOSED), []);

  /* ---------- Mock movement ---------- */

  /**
   * Validates and, if valid, records a transfer in client state. Returns the errors (empty = success).
   * Mock behaviour: the record is relocated to the destination and its history gets a new entry. Splitting a
   * record on a partial move belongs to FR-31 (Stock movements) and is not done here.
   */
  const submitMovement = useCallback(
    (values: StockMovementFormValues): ValidationErrors<MovementField> => {
      const record = records.find((r) => r.id === values.itemId);
      const errors = validateMovement(values, record, locations);
      if (hasErrors(errors) || !record) return errors;

      const quantity = parseQuantity(values.quantity) ?? 0;
      const volume = round2(parseVolume(values.volume) ?? 0);
      const destination = locations.find((l) => l.id === values.destinationLocationId);
      if (!destination) return { destinationLocationId: 'Select a registered storage location.' };

      if (!USE_MOCK_API) {
        void send(
          async () => {
            await recordLedger({
              itemId: Number(record.id),
              type: 'TRANSFER',
              quantityM3: volume,
              toLocation: destination.name,
              reason: values.remarks.trim(),
            });
            return t('stockOverview.toast.movementRecorded', {
              itemCode: record.itemCode,
              destination: destination.name,
            });
          },
          () => setMovementDialog(CLOSED),
        );
        return {};
      }

      const timestamp = nowTimestamp();
      const sequence = movements.length + 1;
      const movement: StockMovement = {
        id: `MOV-${String(sequence).padStart(4, '0')}`,
        itemId: record.id,
        sourceLocationId: record.locationId,
        destinationLocationId: destination.id,
        quantity,
        volume,
        remarks: values.remarks.trim(),
        timestamp,
        actor: CURRENT_USER,
      };
      const entry: StockMovementHistory = {
        id: `${record.id}-${movement.id}`,
        itemId: record.id,
        kind: 'TRANSFER',
        title: t('stockOverview.history.transferred', { quantity: formatQuantity(quantity), volume: formatVolume(volume), destination: destination.name }),
        timestamp,
        actor: CURRENT_USER,
        locationName: destination.name,
      };

      setMovements((current) => [movement, ...current]);
      setRecords((current) =>
        current.map((r) => (r.id === record.id ? { ...r, locationId: destination.id, updatedMinutesAgo: 0 } : r)),
      );
      setHistory((current) => ({ ...current, [record.id]: [entry, ...(current[record.id] ?? [])] }));
      setMovementDialog(CLOSED);
      showToast('success', t('stockOverview.toast.movementRecorded', { itemCode: record.itemCode, destination: destination.name }));
      return {};
    },
    [records, locations, movements.length, send, showToast, t],
  );

  /* ---------- Mock adjustment request ---------- */

  /** Queues a PENDING_APPROVAL request. Stock quantities and volumes are NOT changed. */
  const submitAdjustment = useCallback(
    (values: StockAdjustmentFormValues): ValidationErrors<AdjustmentField> => {
      const record = records.find((r) => r.id === values.itemId);
      const errors = validateAdjustment(values, record);
      if (hasErrors(errors) || !record) return errors;

      const quantity = parseQuantity(values.quantity) ?? 0;
      const volume = round2(parseVolume(values.volume) ?? 0);

      if (!USE_MOCK_API) {
        void send(
          async () => {
            await recordLedger({
              itemId: Number(record.id),
              type: values.type === 'DAMAGE_WRITE_OFF' ? 'SCRAP' : 'ADJUST',
              quantityM3: Math.abs(volume),
              direction: volume < 0 ? 'decrease' : 'increase',
              reason: values.reason.trim(),
            });
            return t('stockOverview.toast.adjustmentSubmitted', { itemCode: record.itemCode });
          },
          () => setAdjustmentDialog(CLOSED),
        );
        return {};
      }

      const timestamp = nowTimestamp();
      const adjustment: StockAdjustment = {
        id: `ADJ-${String(adjustments.length + 1).padStart(4, '0')}`,
        itemId: record.id,
        type: values.type,
        quantity,
        volume,
        reason: values.reason.trim(),
        status: 'PENDING_APPROVAL',
        requestedAt: timestamp,
        requestedBy: CURRENT_USER,
      };
      const sign = quantity > 0 ? '+' : '−';
      const entry: StockMovementHistory = {
        id: `${record.id}-${adjustment.id}`,
        itemId: record.id,
        kind: 'ADJUSTMENT_REQUESTED',
        title: t('stockOverview.history.adjustmentRequested', { quantity: `${sign}${formatQuantity(Math.abs(quantity))}`, volume: `${sign}${formatVolume(Math.abs(volume))}` }),
        timestamp,
        actor: CURRENT_USER,
      };

      setAdjustments((current) => [adjustment, ...current]);
      setHistory((current) => ({ ...current, [record.id]: [entry, ...(current[record.id] ?? [])] }));
      setAdjustmentDialog(CLOSED);
      showToast(
        'info',
        t('stockOverview.toast.adjustmentSubmitted', { itemCode: record.itemCode }),
      );
      return {};
    },
    [records, adjustments.length, send, showToast, t],
  );

  /* ---------- CSV export ---------- */

  /** Exports what the table currently shows across all pages (filters + tab applied). */
  const exportCsv = useCallback(() => {
    if (visible.length === 0) {
      showToast('error', t('stockOverview.toast.nothingToExport'));
      return;
    }
    try {
      const fileName = exportFileName();
      downloadCsv(generateCsv(visible, locations), fileName);
      showToast('success', t(visible.length === 1 ? 'stockOverview.toast.exportedOne' : 'stockOverview.toast.exported', { count: visible.length, fileName }));
    } catch {
      showToast('error', t('stockOverview.toast.exportFailed'));
    }
  }, [visible, locations, showToast, t]);

  return {
    // data
    records,
    locations,
    locationName,
    speciesOptions,
    stats,
    pendingAdjustmentCount: adjustments.length,
    // table
    pageRecords,
    /** Every record in the active tab that passes the filters; the shared DataTable pages them. */
    visibleRecords: visible,
    visibleCount: visible.length,
    categoryCounts,
    category,
    setCategory,
    page: currentPage,
    totalPages,
    rangeStart,
    rangeEnd,
    goToPage,
    // filters
    filters,
    draft,
    activeFilterCount: countFilters(filters),
    hasPendingFilterChanges,
    setSearch,
    updateDraft,
    applyDraft,
    resetFilters,
    // drawer & dialogs
    selectedDetails,
    openDetails,
    closeDetails,
    movementDialog,
    openMovement,
    closeMovement,
    submitMovement,
    adjustmentDialog,
    openAdjustment,
    closeAdjustment,
    submitAdjustment,
    // export & feedback
    exportCsv,
    toast,
    dismissToast,
  };
}

export type StockOverviewState = ReturnType<typeof useStockOverview>;
