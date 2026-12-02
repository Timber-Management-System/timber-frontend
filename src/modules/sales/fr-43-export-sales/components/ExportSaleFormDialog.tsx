'use client';

/**
 * FR-43 Export Sales - create / edit popup with steps (standard template layout):
 *   Step 1: Order & Shipping (reference, order date, ETD, customer, destination, incoterm, container)
 *   Step 2: Timber & Valuation (species/grade, currency, volume m³, total value, note)
 *   Step 3: Review & BR-12 compliance summary
 */
import { useEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Stepper } from '@/shared/components/ui/Stepper';
import { TextField } from '@/shared/components/ui/TextField';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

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
import type { ExportCurrency, ExportSaleFormValues, ExportSaleItem } from '../types/export-sales.types';

import styles from './ExportSalesPage.module.css';
import { formatMoney } from './status';

/** TODO: load master data options from FR-57 endpoints when ready. */
const DESTINATION_OPTIONS = [
  'Sweden',
  'UAE',
  'UK',
  'Germany',
  'Australia',
  'Norway',
  'United States',
  'Japan',
  'India',
].map((country) => ({ value: country, label: country }));

const INCOTERM_OPTIONS = [
  'FOB Colombo',
  'CIF Jebel Ali',
  'CIF Hamburg',
  'CIF Felixstowe',
  'CFR Sydney',
  'EXW Mill Yard',
].map((term) => ({ value: term, label: term }));

const CONTAINER_OPTIONS = ['1 × 20 ft', '2 × 20 ft', '1 × 40 ft', '2 × 40 ft', 'LCL Consolidation'].map((c) => ({
  value: c,
  label: c,
}));

const SPECIES_GRADE_OPTIONS = ['Teak A', 'Teak B', 'Mahogany A', 'Mahogany B', 'Jack A', 'Nedun A'].map((s) => ({
  value: s,
  label: s,
}));

const CURRENCY_OPTIONS: { value: ExportCurrency; label: string }[] = [
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
  { value: 'GBP', label: 'GBP' },
  { value: 'AUD', label: 'AUD' },
  { value: 'LKR', label: 'LKR' },
];

const FORM_ID = 'export-sale-form';
const LAST_STEP = STEP_FIELDS.length - 1;

function blockInvalidNumericKey(e: KeyboardEvent<HTMLInputElement>) {
  if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
}

function toDateInput(value: string | undefined, fallback = ''): string {
  return value ? value.slice(0, 10) : fallback;
}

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
  const locale = useLocale();
  const [step, setStep] = useState(0);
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
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<'draft' | 'final' | null>(null);
  const busy = saving !== null;
  const isDirty = (Object.keys(initialValues) as (keyof ExportSaleFormValues)[]).some(
    (k) => values[k] !== initialValues[k],
  );

  const originalOrderDate = item?.orderDate ? item.orderDate.slice(0, 10) : undefined;
  const minOrderDate =
    originalOrderDate && originalOrderDate < isoDateOffset(-7) ? originalOrderDate : isoDateOffset(-7);
  const minEtdDate = values.orderDate || undefined;

  const isDraft = !item || item.orderStatus === 'DRAFT';
  const steps = [t('exportSales.step.information'), t('exportSales.step.valuation'), t('exportSales.step.review')];

  const parsedVolume = Number(values.volumeM3);
  const parsedValue = Number(values.totalValue);
  const hasValidVolume = values.volumeM3.trim() !== '' && Number.isFinite(parsedVolume) && parsedVolume > 0;
  const hasValidValue = values.totalValue.trim() !== '' && Number.isFinite(parsedValue) && parsedValue > 0;
  const unitRate = hasValidVolume && hasValidValue ? parsedValue / parsedVolume : null;
  const set = (field: keyof ExportSaleFormValues) => (e: { target: { value: string } }) => {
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

  const errorText = (field: keyof ExportSaleFormValues) =>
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

    // Moving backward is always allowed
    if (target < step) {
      setStep(target);
      return;
    }

    // Moving forward: strictly validate all steps before the target
    const fieldsToCheck = STEP_FIELDS.slice(0, target).flat();
    const found = validateExportSale(values, fieldsToCheck, {
      originalOrderDate,
      isDraft: false,
    });
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setStep(Math.max(0, firstStepWithError(found)));
      return;
    }
    setStep(target);
  }
  function next() {
    setConfirmDiscard(false);
    const found = validateExportSale(values, STEP_FIELDS[step], {
      originalOrderDate,
      isDraft: false,
    });
    setErrors(found);
    if (Object.keys(found).length === 0) setStep((s) => s + 1);
  }

  async function save(draft: boolean) {
    setConfirmDiscard(false);
    const found = validateExportSale(values, draft ? DRAFT_FIELDS : undefined, {
      originalOrderDate,
      isDraft: draft,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStep(Math.max(0, firstStepWithError(found)));
      return;
    }
    setSaving(draft ? 'draft' : 'final');
    setFailed(false);
    try {
      const input = toExportSaleInput(values);
      const result = item
        ? await updateExportSale(item.id, input, { draft })
        : await createExportSale(input, { draft });
      onSaved(result, {
        created: !item,
        draft,
        submittedDraft: Boolean(item && item.orderStatus === 'DRAFT' && !draft),
      });
      onClose();
    } catch {
      setFailed(true);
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
        {failed && <Callout tone="crit">{t('common.saveError')}</Callout>}
        {step === 0 && (
          <>
            <FormSection number="01" title={t('exportSales.section.order')}>
              <TextField
                label={t('exportSales.field.reference')}
                value={item?.reference ?? t('exportSales.autoRef')}
                readOnly
                hint={t('exportSales.autoRefHint')}
                inputClassName={item ? styles.mono : undefined}
              />
              <TextField
                label={t('exportSales.field.orderDate')}
                type="date"
                min={minOrderDate}
                value={values.orderDate}
                onChange={set('orderDate')}
                error={errorText('orderDate')}
                required
                autoFocus
              />
              <TextField
                label={t('exportSales.field.etd')}
                type="date"
                min={minEtdDate}
                value={values.etd}
                onChange={set('etd')}
                error={errorText('etd')}
                hint={t('exportSales.etdHint')}
                required
              />
              <SelectField
                label={t('exportSales.field.container')}
                options={CONTAINER_OPTIONS}
                value={values.container}
                onChange={set('container')}
              />
            </FormSection>

            <FormSection number="02" title={t('exportSales.section.buyer')}>
              <TextField
                label={t('exportSales.field.customerName')}
                value={values.customerName}
                onChange={set('customerName')}
                error={errorText('customerName')}
                hint={`${values.customerName.trim().length} / ${NAME_MAX}`}
                required
              />
              <SelectField
                label={t('exportSales.field.destinationCountry')}
                options={DESTINATION_OPTIONS}
                placeholder={t('exportSales.selectDestination')}
                value={values.destinationCountry}
                onChange={set('destinationCountry')}
                error={errorText('destinationCountry')}
                required
              />
              <FullWidth>
                <SelectField
                  label={t('exportSales.field.incoterm')}
                  options={INCOTERM_OPTIONS}
                  placeholder={t('exportSales.selectIncoterm')}
                  value={values.incoterm}
                  onChange={set('incoterm')}
                  error={errorText('incoterm')}
                  required
                />
              </FullWidth>
            </FormSection>
          </>
        )}

        {step === 1 && (
          <FormSection number="03" title={t('exportSales.section.valuation')}>
            <SelectField
              label={t('exportSales.field.speciesGrade')}
              options={SPECIES_GRADE_OPTIONS}
              placeholder={t('exportSales.selectSpeciesGrade')}
              value={values.speciesGrade}
              onChange={set('speciesGrade')}
              error={errorText('speciesGrade')}
              required
            />
            <SelectField
              label={t('exportSales.field.currency')}
              options={CURRENCY_OPTIONS}
              value={values.currency}
              onChange={set('currency')}
              required
            />
            <TextField
              label={t('exportSales.field.volumeM3')}
              type="number"
              inputMode="decimal"
              min={0.01}
              step="0.01"
              value={values.volumeM3}
              onChange={set('volumeM3')}
              onKeyDown={blockInvalidNumericKey}
              error={errorText('volumeM3')}
              hint={t('exportSales.volumeBasisHint')}
              required
              autoFocus
            />
            <TextField
              label={t('exportSales.field.totalValue', { currency: values.currency })}
              type="number"
              inputMode="decimal"
              min={1}
              step="0.01"
              value={values.totalValue}
              onChange={set('totalValue')}
              onKeyDown={blockInvalidNumericKey}
              error={errorText('totalValue')}
              hint={
                unitRate !== null
                  ? t('exportSales.unitRateHint', { rate: formatMoney(unitRate, values.currency) })
                  : t('exportSales.unitRateAutoHint')
              }
              required
            />
            <FullWidth>
              <TextField
                label={t('exportSales.field.note')}
                value={values.note}
                onChange={set('note')}
                error={errorText('note')}
                hint={`${values.note.trim().length} / ${NOTE_MAX}`}
              />
            </FullWidth>
          </FormSection>
        )}

        {step === LAST_STEP && (
          <>
            <FormSection
              number="04"
              title={t('exportSales.section.review')}
              description={t('exportSales.reviewHint')}
              columns={1}
            >
              <dl className={styles.details}>
                {[
                  [t('exportSales.field.orderDate'), values.orderDate ? formatDate(values.orderDate, locale) : '—'],
                  [t('exportSales.field.etd'), values.etd ? formatDate(values.etd, locale) : '—'],
                  [t('exportSales.field.customerName'), values.customerName.trim() || '—'],
                  [t('exportSales.field.destinationCountry'), values.destinationCountry || '—'],
                  [t('exportSales.field.incoterm'), values.incoterm || '—'],
                  [t('exportSales.field.container'), values.container || '—'],
                  [
                    t('exportSales.field.volume'),
                    hasValidVolume
                      ? `${parsedVolume.toFixed(2)} m³ ${values.speciesGrade}`.trim()
                      : values.speciesGrade || '—',
                  ],
                  [
                    t('exportSales.field.contractValue'),
                    hasValidValue ? formatMoney(parsedValue, values.currency) : '—',
                  ],
                  ...(unitRate !== null
                    ? [[t('exportSales.field.unitRate'), `${formatMoney(unitRate, values.currency)} / m³`]]
                    : []),
                  [t('exportSales.field.note'), values.note.trim() || '—'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </FormSection>

            <Callout tone="warn">{t('exportSales.br12ReviewNotice')}</Callout>
          </>
        )}
      </form>
    </Dialog>
  );
}
