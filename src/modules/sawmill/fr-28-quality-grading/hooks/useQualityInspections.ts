'use client';

/**
 * State for the FR-28 screen: records, filters, pagination, details drawer, the New Inspection wizard,
 * drafts, mock submission and KPI statistics. Everything lives in React state for the current session –
 * nothing is saved to a server or to browser storage. Data access goes through `../api/`.
 *
 * Presentation details (toast text styling, layout, focus handling) stay in the components.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import { loadInspections, saveInspection } from '../api/quality-inspection.api';
import { validateAll, validateStep } from '../schemas/inspection.schema';
import type {
  FormErrors,
  InspectionFilters,
  InspectionFormData,
  InspectionMasterData,
  InspectionRecord,
  WizardMode,
  WizardStep,
} from '../types';
import {
  calculateStats,
  clampPage,
  createEmptyFormData,
  DEFAULT_FILTERS,
  EMPTY_SESSION_ACTIVITY,
  filterInspections,
  formDataToRecord,
  generateInspectionId,
  getAvailableBatches,
  getPageCount,
  getSpeciesOptions,
  getSubmittedStatus,
  haveActiveFilters,
  paginate,
  recordToFormData,
  serializeForm,
  type SessionActivity,
} from '../utils/inspection-helpers';
import { DEFAULT_PAGE_SIZE } from '../utils/inspection-options';

export interface WizardState {
  mode: WizardMode;
  step: WizardStep;
  form: InspectionFormData;
  /** ID of the record this wizard completes or edits (null for a brand-new inspection). */
  baseId: string | null;
  /** Serialised form at open time – used to detect unsaved changes. */
  snapshot: string;
  errors: FormErrors;
  /** Counts failed validations, so the modal can move focus to the first invalid field once per attempt. */
  attempt: number;
  busy: 'idle' | 'draft' | 'submit';
}

/** Result of an action, with the text for the success / error notification. */
export type ActionOutcome = { ok: true; message: string } | { ok: false; message: string };

const EMPTY_MASTER_DATA: InspectionMasterData = {
  inspectors: [],
  species: [],
  timberTypes: [],
  storageLocations: [],
  batches: [],
  today: '',
  currentInspector: '',
};

export function useQualityInspections() {
  const t = useT();
  const [records, setRecords] = useState<InspectionRecord[]>([]);
  const [masterData, setMasterData] = useState<InspectionMasterData>(EMPTY_MASTER_DATA);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [session, setSession] = useState<SessionActivity>(EMPTY_SESSION_ACTIVITY);

  const [pendingFilters, setPendingFilters] = useState<InspectionFilters>(DEFAULT_FILTERS);
  const [filters, setFilters] = useState<InspectionFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState<number>(DEFAULT_PAGE_SIZE);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wizard, setWizard] = useState<WizardState | null>(null);

  /** Blocks a second click while a save / submit is running (state updates are too slow for that). */
  const busyRef = useRef(false);
  /** Records that were Pending when the user opened them with "Inspect" (they leave the pending KPI on submit). */
  const pendingOriginRef = useRef<Set<string>>(new Set());

  // ---------- Loading (mock) ----------

  useEffect(() => {
    let cancelled = false;
    loadInspections()
      .then(({ records: loadedRecords, master }) => {
        if (cancelled) return;
        setRecords(loadedRecords);
        setMasterData(master);
        setLoadError(false);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setLoadError(false);
    setLoadAttempt((n) => n + 1);
  }, []);

  // Photos are browser object URLs: release them all when the screen goes away.
  const evidenceUrlsRef = useRef<string[]>([]);
  useEffect(() => {
    evidenceUrlsRef.current = [...records.flatMap((r) => r.evidence), ...(wizard?.form.evidence ?? [])].map(
      (item) => item.previewUrl,
    );
  });
  useEffect(
    () => () => {
      evidenceUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  // ---------- Filters, search & pagination ----------

  const filtered = useMemo(() => filterInspections(records, filters), [records, filters]);
  const currentPage = clampPage(page, filtered.length, pageSize);
  const visibleRecords = useMemo(() => paginate(filtered, currentPage, pageSize), [filtered, currentPage, pageSize]);
  const speciesOptions = useMemo(() => getSpeciesOptions(records), [records]);
  const liveToday = USE_MOCK_API ? undefined : masterData.today;
  const stats = useMemo(() => calculateStats(records, session, liveToday), [records, session, liveToday]);

  const setPendingFilter = useCallback(<K extends keyof InspectionFilters>(key: K, value: InspectionFilters[K]) => {
    setPendingFilters((current) => ({ ...current, [key]: value }));
  }, []);

  const applyFilters = useCallback(() => {
    setFilters(pendingFilters);
    setPage(1);
  }, [pendingFilters]);

  const resetFilters = useCallback(() => {
    setPendingFilters(DEFAULT_FILTERS);
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }, []);

  const setPageSize = useCallback((size: number) => {
    setPageSizeState(size);
    setPage(1);
  }, []);

  // ---------- Details drawer ----------

  const selectedRecord = useMemo(() => records.find((r) => r.id === selectedId) ?? null, [records, selectedId]);
  const openDetails = useCallback((id: string) => setSelectedId(id), []);
  const closeDetails = useCallback(() => setSelectedId(null), []);

  // ---------- Wizard ----------

  const openWizard = useCallback((mode: WizardMode, form: InspectionFormData, baseId: string | null) => {
    setWizard({ mode, step: 1, form, baseId, snapshot: serializeForm(form), errors: {}, attempt: 0, busy: 'idle' });
  }, []);

  const openNewInspection = useCallback(() => {
    const id = generateInspectionId(records.map((r) => r.id));
    openWizard('new', createEmptyFormData(id, masterData.today, masterData.currentInspector), null);
  }, [records, masterData, openWizard]);

  /** "Inspect" on a pending row: the wizard opens with that record's details. */
  const openInspect = useCallback(
    (id: string) => {
      const record = records.find((r) => r.id === id);
      if (!record) return;
      pendingOriginRef.current.add(id);
      const form = recordToFormData(record);
      openWizard(
        'inspect',
        { ...form, inspectionDate: masterData.today, inspector: form.inspector || masterData.currentInspector },
        id,
      );
    },
    [records, masterData, openWizard],
  );

  /** Pencil on a row: resumes a draft, or edits a submitted record. */
  const openEdit = useCallback(
    (id: string) => {
      const record = records.find((r) => r.id === id);
      if (!record) return;
      if (record.status === 'PENDING') {
        openInspect(id);
        return;
      }
      openWizard(record.status === 'DRAFT' ? 'draft' : 'edit', recordToFormData(record), id);
    },
    [records, openInspect, openWizard],
  );

  const updateForm = useCallback((patch: Partial<InspectionFormData>) => {
    setWizard((current) => {
      if (!current) return current;
      const errors = { ...current.errors };
      for (const key of Object.keys(patch) as (keyof InspectionFormData)[]) delete errors[key];
      if ('evidence' in patch) delete errors.evidence;
      return { ...current, form: { ...current.form, ...patch }, errors };
    });
  }, []);

  /** Validates the current step; moves forward only when it is valid. */
  const goNext = useCallback(() => {
    setWizard((current) => {
      if (!current || current.step === 3) return current;
      const errors = validateStep(current.step, current.form);
      if (Object.keys(errors).length > 0) return { ...current, errors, attempt: current.attempt + 1 };
      return { ...current, step: current.step === 1 ? 2 : 3, errors: {} };
    });
  }, []);

  const goBack = useCallback(() => {
    setWizard((current) => {
      if (!current || current.step === 1) return current;
      return { ...current, step: current.step === 3 ? 2 : 1, errors: {} };
    });
  }, []);

  /** Closes the wizard. Photos that were never saved into a record are released. */
  const closeWizard = useCallback(() => {
    if (wizard) {
      const saved = new Set(records.flatMap((r) => r.evidence.map((item) => item.id)));
      wizard.form.evidence
        .filter((item) => !saved.has(item.id))
        .forEach((item) => URL.revokeObjectURL(item.previewUrl));
    }
    setWizard(null);
  }, [wizard, records]);

  const wizardDirty = wizard !== null && serializeForm(wizard.form) !== wizard.snapshot;

  const batchOptions = useMemo(
    () => getAvailableBatches(masterData.batches, records, wizard?.form.productionBatchId ?? ''),
    [masterData.batches, records, wizard?.form.productionBatchId],
  );

  const storeRecord = useCallback((record: InspectionRecord) => {
    setRecords((current) =>
      current.some((r) => r.id === record.id)
        ? current.map((r) => (r.id === record.id ? record : r))
        : [record, ...current],
    );
  }, []);

  /** Save as Draft: keeps every entered value in session state and closes the wizard. */
  const saveDraft = useCallback(async (): Promise<ActionOutcome> => {
    if (!wizard || busyRef.current) return { ok: false, message: t('qualityGrading.toast.draftBusy') };
    busyRef.current = true;
    setWizard((current) => (current ? { ...current, busy: 'draft' } : current));
    try {
      const base = wizard.baseId ? records.find((r) => r.id === wizard.baseId) : undefined;
      const saved = await saveInspection(formDataToRecord(wizard.form, 'DRAFT', base), 'DRAFT', !base);
      storeRecord(saved);
      setWizard(null);
      return { ok: true, message: t('qualityGrading.toast.draftSaved', { id: saved.id }) };
    } catch (e) {
      setWizard((current) => (current ? { ...current, busy: 'idle' } : current));
      const reason = e instanceof ApiError ? e.serverMessage : undefined;
      return { ok: false, message: reason ?? t('qualityGrading.toast.draftError') };
    } finally {
      busyRef.current = false;
    }
  }, [wizard, records, storeRecord, t]);

  /** Submit Inspection: validates every step, builds the record, updates the table and the KPIs. */
  const submit = useCallback(async (): Promise<ActionOutcome> => {
    if (!wizard || busyRef.current) return { ok: false, message: t('qualityGrading.toast.submitBusy') };

    const { errors, firstInvalidStep } = validateAll(wizard.form);
    const { grade } = wizard.form;
    if (firstInvalidStep !== null || grade === null) {
      setWizard((current) =>
        current
          ? { ...current, errors, step: firstInvalidStep ?? current.step, attempt: current.attempt + 1 }
          : current,
      );
      return { ok: false, message: t('qualityGrading.toast.fixErrors') };
    }

    busyRef.current = true;
    setWizard((current) => (current ? { ...current, busy: 'submit', errors: {} } : current));
    try {
      const status = getSubmittedStatus(grade);
      const base = wizard.baseId ? records.find((r) => r.id === wizard.baseId) : undefined;
      const saved = await saveInspection(formDataToRecord(wizard.form, status, base), status, !base);
      storeRecord(saved);
      setSession((current) => ({
        submittedIds: new Set(current.submittedIds).add(saved.id),
        completedPendingIds: pendingOriginRef.current.has(saved.id)
          ? new Set(current.completedPendingIds).add(saved.id)
          : current.completedPendingIds,
      }));
      setWizard(null);
      const result = saved.grade === 'REJECTED' ? t('qualityGrading.grade.REJECTED') : t(`qualityGrading.grade.${saved.grade}`);
      return {
        ok: true,
        message: wizard.mode === 'edit'
          ? t('qualityGrading.toast.updated', { id: saved.id, result })
          : t('qualityGrading.toast.submitted', { id: saved.id, result }),
      };
    } catch (e) {
      setWizard((current) => (current ? { ...current, busy: 'idle' } : current));
      const reason = e instanceof ApiError ? e.serverMessage : undefined;
      return { ok: false, message: reason ?? t('qualityGrading.toast.submitError') };
    } finally {
      busyRef.current = false;
    }
  }, [wizard, records, storeRecord, t]);

  return {
    // data
    loading,
    loadError,
    retryLoad,
    stats,
    speciesOptions,
    // filters & pagination
    pendingFilters,
    setPendingFilter,
    applyFilters,
    resetFilters,
    hasActiveFilters: haveActiveFilters(filters),
    visibleRecords,
    /** Every record that passes the filters; the shared DataTable pages them. */
    filteredRecords: filtered,
    totalRecords: filtered.length,
    page: currentPage,
    pageSize,
    pageCount: getPageCount(filtered.length, pageSize),
    setPage,
    setPageSize,
    // drawer
    selectedRecord,
    openDetails,
    closeDetails,
    // wizard
    wizard,
    wizardDirty,
    masterData,
    batchOptions,
    openNewInspection,
    openInspect,
    openEdit,
    updateForm,
    goNext,
    goBack,
    closeWizard,
    saveDraft,
    submit,
  };
}
