'use client';

/**
 * FR-43 Export Sales - create / edit popup with steps (standard template layout):
 *   Step 1: Order & Shipping (reference, order date, ETD, customer, destination, incoterm, container)
 *   Step 2: Timber & Valuation (species/grade, currency, volume m³, total value, note)
 *   Step 3: Review & BR-12 compliance summary
 */
import { useEffect, useRef, useState, type SubmitEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Stepper } from '@/shared/components/ui/Stepper';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { createExportSale, updateExportSale } from '../api/export-sales.api';
import {
  DRAFT_FIELDS,
  NAME_MAX,
  NOTE_MAX,
  STEP_FIELDS,
  firstStepWithError,
  isoDateOffset,
  toExportSaleInput,
  validateExportSale,
  type FieldErrors,
} from '../schemas/export-sales.schema';
import type { ExportSaleFormValues, ExportSaleItem, RevisionEditableField } from '../types/export-sales.types';

import styles from './ExportSalesPage.module.css';
import { toDateInput } from './form/export-sales.options';
import { ExportSaleFormSteps } from './form/ExportSaleFormSteps';
import { canEditOrderField, isInRevision, revisionFieldLabelKey } from './revision';
import { failureText } from './status';

const FORM_ID = 'export-sale-form';
const LAST_STEP = STEP_FIELDS.length - 1;

export interface SavedInfo {
  created: boolean;
  draft: boolean;
  submittedDraft: boolean;
}

export function ExportSaleFormDialog({
  item,
  onClose,
  onSaved,
}: {
  /** The order to edit; leave out to create a new one. */
  item?: ExportSaleItem;
  onClose: () => void;
  onSaved: (item: ExportSaleItem, info: SavedInfo) => void;
}) {
  const t = useT();
  const inRevision = Boolean(item && isInRevision(item));
  const isFieldLocked = (field: RevisionEditableField) => !canEditOrderField(item, field);

  const [step, setStep] = useState(() => {
    if (!item || !isInRevision(item)) return 0;
    const firstEditableStep = STEP_FIELDS.findIndex((fields) => fields.some((field) => canEditOrderField(item, field)));
    return firstEditableStep >= 0 ? firstEditableStep : 0;
  });

  const [initialValues] = useState<ExportSaleFormValues>(() => ({
    orderDate: toDateInput(item?.orderDate, isoDateOffset(0)),
    etd: toDateInput(item?.etd),
    customerName: item?.customerName ?? '',
    destinationCountry: item?.destinationCountry ?? '',
    incoterm: item?.incoterm ?? 'FOB Colombo',
    container: item?.container ?? '1 × 20 ft',
    speciesGrade: item?.speciesGrade ?? '',
    currency: item?.currency ?? 'USD',
    volumeM3: item?.volumeM3 === undefined ? '' : String(item.volumeM3),
    totalValue: item?.totalValue === undefined ? '' : String(item.totalValue),
    note: item?.note ?? '',
  }));

  const [values, setValues] = useState<ExportSaleFormValues>(initialValues);
  const [errors, setErrors] = useState<FieldErrors<ExportSaleFormValues>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const discardBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (confirmDiscard) {
      discardBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [confirmDiscard]);

  const [failed, setFailed] = useState<string | null>(null);
  const [saving, setSaving] = useState<'draft' | 'final' | null>(null);
  const busy = saving !== null;
  const isDirty = (Object.keys(initialValues) as (keyof ExportSaleFormValues)[]).some(
    (k) => values[k] !== initialValues[k],
  );

  const originalOrderDate = item?.orderDate ? item.orderDate.slice(0, 10) : undefined;
  const minOrderDate =
    originalOrderDate && originalOrderDate < isoDateOffset(-7) ? originalOrderDate : isoDateOffset(-7);
  const maxOrderDate = inRevision && isFieldLocked('etd') && values.etd ? values.etd : undefined;
  const minEtdDate = values.orderDate || undefined;

  const isDraft = !item || item.orderStatus === 'DRAFT';
  const steps = [t('exportSales.step.information'), t('exportSales.step.valuation'), t('exportSales.step.review')];

  function validateScoped(fields: RevisionEditableField[], draft: boolean): FieldErrors<ExportSaleFormValues> {
    const scopedFields = inRevision ? fields.filter((field) => !isFieldLocked(field)) : fields;
    const found = validateExportSale(values, scopedFields, {
      originalOrderDate,
      isDraft: draft,
    });
    if (
      inRevision &&
      scopedFields.includes('orderDate') &&
      isFieldLocked('etd') &&
      values.etd &&
      values.orderDate &&
      values.orderDate > values.etd
    ) {
      found.orderDate = 'exportSales.validation.etdBeforeOrder';
    }
    return found;
  }

  const set = (field: RevisionEditableField) => (e: { target: { value: string } }) => {
    if (isFieldLocked(field)) return;
    setConfirmDiscard(false);
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field] || (field === 'orderDate' && errors.etd)) {
      setErrors((errs) => ({
        ...errs,
        [field]: undefined,
        ...(field === 'orderDate' ? { etd: undefined } : {}),
      }));
    }
  };

  const errorText = (field: RevisionEditableField) =>
    errors[field] && t(errors[field], { max: field === 'note' ? NOTE_MAX : NAME_MAX });

  function requestClose() {
    if (busy) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  function goToStep(target: number) {
    if (busy || target === step) return;
    setConfirmDiscard(false);

    if (target < step) {
      setStep(target);
      return;
    }

    const found = validateScoped(STEP_FIELDS.slice(0, target).flat(), false);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setStep(Math.max(0, firstStepWithError(found)));
      return;
    }
    setStep(target);
  }

  function next() {
    setConfirmDiscard(false);
    const found = validateScoped(STEP_FIELDS[step], false);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep((s) => s + 1);
  }

  async function save(draft: boolean) {
    setConfirmDiscard(false);
    const effectiveDraft = inRevision ? false : draft;
    const fields = effectiveDraft ? DRAFT_FIELDS : STEP_FIELDS.flat();
    const found = validateScoped(fields, effectiveDraft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStep(Math.max(0, firstStepWithError(found)));
      return;
    }
    setSaving(effectiveDraft ? 'draft' : 'final');
    setFailed(null);
    try {
      const input = toExportSaleInput(values);
      const result = item
        ? await updateExportSale(item.id, input, { draft: effectiveDraft })
        : await createExportSale(input, { draft: effectiveDraft });
      onSaved(result, {
        created: !item,
        draft: effectiveDraft,
        submittedDraft: Boolean(item && item.orderStatus === 'DRAFT' && !effectiveDraft),
      });
    } catch (err) {
      setFailed(failureText(err, t('common.saveError')));
    } finally {
      setSaving(null);
    }
  }

  function onSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < LAST_STEP) next();
    else void save(false);
  }

  const finalLabel = !item
    ? t('exportSales.submit')
    : item.orderStatus === 'DRAFT'
      ? t('exportSales.submitOrder')
      : inRevision
        ? t('exportSales.saveRevisionChanges')
        : t('common.saveChanges');

  return (
    <Dialog
      open
      onClose={requestClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('exportSales.eyebrow')}
      title={item ? t('exportSales.editTitle', { ref: item.reference }) : t('exportSales.createTitle')}
      description={t('exportSales.formDescription')}
      subheader={
        <Stepper
          steps={steps}
          current={step}
          label={t('common.progress')}
          completedLabel={t('common.completed')}
          onStepClick={busy ? undefined : goToStep}
        />
      }
      closeLabel={t('common.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="ghost" onClick={requestClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <>
          {step > 0 && (
            <Button
              variant="secondary"
              onClick={() => {
                setConfirmDiscard(false);
                setStep((s) => s - 1);
              }}
              disabled={busy}
            >
              {t('common.back')}
            </Button>
          )}
          {isDraft && (
            <Button
              variant="secondary"
              onClick={() => void save(true)}
              loading={saving === 'draft'}
              disabled={saving === 'final'}
            >
              {t('common.saveDraft')}
            </Button>
          )}
          <Button type="submit" form={FORM_ID} loading={saving === 'final'} disabled={saving === 'draft'}>
            {step < LAST_STEP ? t('common.continue') : finalLabel}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className={styles.form}>
        {confirmDiscard && (
          <div ref={discardBarRef} className={styles.discardBar} role="alert">
            <span>{t('exportSales.discardTitle')}</span>
            <div className={styles.discardActions}>
              <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmDiscard(false)}>
                {t('exportSales.keepEditing')}
              </Button>
              <Button type="button" variant="danger" size="sm" onClick={onClose}>
                {t('exportSales.discard')}
              </Button>
            </div>
          </div>
        )}
        {failed && <Callout tone="crit">{failed}</Callout>}
        {inRevision && item?.revisionRequest && (
          <div className={styles.revisionBanner} role="region" aria-label={t('exportSales.revisionFormBannerTitle')}>
            <p className={styles.revisionBannerTitle}>{t('exportSales.revisionFormBannerTitle')}</p>
            <p className={styles.revisionBannerNote}>{item.revisionRequest.note}</p>
            <div className={styles.revisionChipList}>
              {item.revisionRequest.allowedFields.map((field) => (
                <span key={field} className={styles.revisionChip}>
                  {t(revisionFieldLabelKey(field))}
                </span>
              ))}
            </div>
          </div>
        )}
        <ExportSaleFormSteps
          step={step}
          item={item}
          inRevision={inRevision}
          values={values}
          minOrderDate={minOrderDate}
          maxOrderDate={maxOrderDate}
          minEtdDate={minEtdDate}
          isFieldLocked={isFieldLocked}
          onFieldChange={set}
          errorText={errorText}
        />
      </form>
    </Dialog>
  );
}
