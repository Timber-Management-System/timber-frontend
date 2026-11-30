'use client';

/**
 * FR-43 Export Sales - New Export Order screen.
 * All text strings are marked with TODO:i18n for the translation pass (WR-08).
 */
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { validateExportSaleCreate } from '../schemas/export-sales.schema';
import type { FieldErrors } from '../schemas/export-sales.schema';
import type { ExportSaleCreateInput } from '../types/export-sales.types';

import styles from './NewExportOrderView.module.css';

/* Map i18n validation keys to readable text until WR-08 is wired */
const ERROR_MESSAGE: Record<string, string> = {
  'validation.required': 'This field is required.', // TODO:i18n
  'validation.tooLong': 'Must be 160 characters or fewer.', // TODO:i18n
  'validation.mustBePositive': 'Must be greater than 0.', // TODO:i18n
};

const COMMON_DESTINATIONS = [
  'UAE',
  'UK',
  'Germany',
  'Australia',
  'Norway',
  'United States',
  'Japan',
  'India',
];

interface FormValues {
  customerName: string;
  destinationCountry: string;
  volumeM3: string;
  totalValueLkr: string;
  orderDate: string;
}

interface NewExportOrderViewProps {
  submitting: boolean;
  submitError: unknown;
  onSubmit: (input: ExportSaleCreateInput) => Promise<unknown>;
  onCancel: () => void;
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatLkr(value: number): string {
  return `LKR ${Math.round(value).toLocaleString('en-LK')}`;
}

function formatPreviewDate(dateStr: string): string {
  if (!dateStr) return 'Not set';
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 'Not set';
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function NewExportOrderView({
  submitting,
  submitError,
  onSubmit,
  onCancel,
}: NewExportOrderViewProps) {
  const initialDate = useMemo(() => getTodayIsoDate(), []);

  const [values, setValues] = useState<FormValues>({
    customerName: '',
    destinationCountry: '',
    volumeM3: '',
    totalValueLkr: '',
    orderDate: initialDate,
  });
  const [errors, setErrors] = useState<FieldErrors<ExportSaleCreateInput>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isDirty =
    values.customerName.trim() !== '' ||
    values.destinationCountry.trim() !== '' ||
    values.volumeM3 !== '' ||
    values.totalValueLkr !== '' ||
    values.orderDate !== initialDate;

  const parsedVolume = Number(values.volumeM3);
  const parsedValue = Number(values.totalValueLkr);
  const hasValidVolume = Number.isFinite(parsedVolume) && parsedVolume > 0;
  const hasValidValue = Number.isFinite(parsedValue) && parsedValue > 0;
  const unitRateLkr = hasValidVolume && hasValidValue ? parsedValue / parsedVolume : null;

  function buildPayload(current: FormValues): ExportSaleCreateInput {
    return {
      customerName: current.customerName.trim(),
      destinationCountry: current.destinationCountry.trim(),
      volumeM3: Number(current.volumeM3),
      totalValueLkr: Number(current.totalValueLkr),
      orderDate: current.orderDate ? `${current.orderDate}T00:00:00Z` : '',
    };
  }

  function updateField<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setConfirmDiscard(false);
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handleBlur<K extends keyof FormValues>(field: K) {
    const fieldValidation = validateExportSaleCreate(buildPayload(values));
    setErrors((prev) => ({ ...prev, [field]: fieldValidation[field] }));
  }

  function handleRequestCancel() {
    if (isDirty && !submitting) {
      setConfirmDiscard(true);
      return;
    }
    onCancel();
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setConfirmDiscard(false);

    const payload = buildPayload(values);
    const validationErrors = validateExportSaleCreate(payload);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      await onSubmit(payload);
    } catch {
      // Error state is managed by useExportSales
    }
  }

  return (
    <section className={styles.page} aria-labelledby="new-export-order-title">
      {/* ── Top Navigation & Header ── */}
      <div className={styles.topBar}>
        <Button variant="ghost" size="sm" onClick={handleRequestCancel} disabled={submitting}>
          ← Back to Export Sales {/* TODO:i18n */}
        </Button>
      </div>

      <header className={styles.head}>
        <div className={styles.headText}>
          {/* <p className={styles.kicker}>FR-43 / Export Sales / New Order</p> */}
          <h1 id="new-export-order-title" className={styles.title}>
            New Export Order {/* TODO:i18n exportSales.newOrderTitle */}
          </h1>
          <p className={styles.subtitle}>
            Register an international timber order. Export permits and customs documents can be
            attached once the draft is created. {/* TODO:i18n */}
          </p>
        </div>
      </header>

      {/* ── Unsaved changes guard (User Control & Freedom) ── */}
      {confirmDiscard && (
        <div className={styles.discardBar} role="alert">
          <div className={styles.discardText}>
            <Icon name="warning" size={16} />
            <span>You have unsaved order details. Discard changes and return to the list?</span>
          </div>
          <div className={styles.discardActions}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConfirmDiscard(false)}
            >
              Keep editing {/* TODO:i18n */}
            </Button>
            <Button type="button" variant="danger" size="sm" onClick={onCancel}>
              Discard changes {/* TODO:i18n */}
            </Button>
          </div>
        </div>
      )}

      {/* ── Two-Column Workspace ── */}
      <div className={styles.workspace}>
        {/* Left: Structured Form Card */}
        <form className={styles.formCard} onSubmit={handleSubmit} noValidate>
          {Boolean(submitError) && (
            <p role="alert" className={styles.submitError}>
              Could not create export order. Please check your connection and try again.{' '}
              {/* TODO:i18n */}
            </p>
          )}

          {/* Section 1: Buyer & Destination */}
          <fieldset className={styles.fieldset}>
            <legend className={styles.sectionTitle}>
              1. Buyer &amp; Destination {/* TODO:i18n */}
            </legend>
            <p className={styles.sectionHint}>
              Enter the overseas buyer and shipment destination details. {/* TODO:i18n */}
            </p>

            <div className={styles.grid}>
              <div className={`${styles.field} ${styles.fullWidth}`}>
                <label htmlFor="customerName" className={styles.label}>
                  Customer name <span className={styles.required}>*</span> {/* TODO:i18n */}
                </label>
                <input
                  id="customerName"
                  type="text"
                  autoComplete="organization"
                  className={`${styles.input} ${errors.customerName ? styles.inputError : ''}`}
                  placeholder="e.g. Al Noor Trading LLC" /* TODO:i18n */
                  value={values.customerName}
                  onChange={(e) => updateField('customerName', e.target.value)}
                  onBlur={() => handleBlur('customerName')}
                  aria-invalid={Boolean(errors.customerName)}
                  aria-describedby={errors.customerName ? 'customerName-error' : undefined}
                  disabled={submitting}
                />
                {errors.customerName && (
                  <p id="customerName-error" className={styles.fieldError} role="alert">
                    {ERROR_MESSAGE[errors.customerName] ?? errors.customerName}
                  </p>
                )}
              </div>

              <div className={styles.field}>
                <label htmlFor="destinationCountry" className={styles.label}>
                  Destination country <span className={styles.required}>*</span> {/* TODO:i18n */}
                </label>
                <input
                  id="destinationCountry"
                  type="text"
                  list="export-destinations-list"
                  autoComplete="country-name"
                  className={`${styles.input} ${errors.destinationCountry ? styles.inputError : ''}`}
                  placeholder="Select or type country" /* TODO:i18n */
                  value={values.destinationCountry}
                  onChange={(e) => updateField('destinationCountry', e.target.value)}
                  onBlur={() => handleBlur('destinationCountry')}
                  aria-invalid={Boolean(errors.destinationCountry)}
                  aria-describedby={
                    errors.destinationCountry ? 'destinationCountry-error' : 'destination-hint'
                  }
                  disabled={submitting}
                />
                <datalist id="export-destinations-list">
                  {COMMON_DESTINATIONS.map((country) => (
                    <option key={country} value={country} />
                  ))}
                </datalist>
                {errors.destinationCountry ? (
                  <p id="destinationCountry-error" className={styles.fieldError} role="alert">
                    {ERROR_MESSAGE[errors.destinationCountry] ?? errors.destinationCountry}
                  </p>
                ) : (
                  <p id="destination-hint" className={styles.helperText}>
                    Start typing for common export destinations. {/* TODO:i18n */}
                  </p>
                )}
              </div>

              <div className={styles.field}>
                <label htmlFor="orderDate" className={styles.label}>
                  Order date <span className={styles.required}>*</span> {/* TODO:i18n */}
                </label>
                <input
                  id="orderDate"
                  type="date"
                  className={`${styles.input} ${styles.mono} ${errors.orderDate ? styles.inputError : ''}`}
                  value={values.orderDate}
                  onChange={(e) => updateField('orderDate', e.target.value)}
                  onBlur={() => handleBlur('orderDate')}
                  aria-invalid={Boolean(errors.orderDate)}
                  aria-describedby={errors.orderDate ? 'orderDate-error' : undefined}
                  disabled={submitting}
                />
                {errors.orderDate && (
                  <p id="orderDate-error" className={styles.fieldError} role="alert">
                    {ERROR_MESSAGE[errors.orderDate] ?? errors.orderDate}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <hr className={styles.divider} />

          {/* Section 2: Volume & Valuation */}
          <fieldset className={styles.fieldset}>
            <legend className={styles.sectionTitle}>
              2. Volume &amp; Valuation {/* TODO:i18n */}
            </legend>
            <p className={styles.sectionHint}>
              Specify total timber volume and agreed contract value in Sri Lankan Rupees.{' '}
              {/* TODO:i18n */}
            </p>

            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor="volumeM3" className={styles.label}>
                  Timber volume <span className={styles.required}>*</span> {/* TODO:i18n */}
                </label>
                <div
                  className={`${styles.inputGroup} ${errors.volumeM3 ? styles.inputGroupError : ''}`}
                >
                  <input
                    id="volumeM3"
                    type="number"
                    min="0"
                    step="0.01"
                    className={`${styles.groupInput} ${styles.mono}`}
                    placeholder="0.00"
                    value={values.volumeM3}
                    onChange={(e) => updateField('volumeM3', e.target.value)}
                    onBlur={() => handleBlur('volumeM3')}
                    aria-invalid={Boolean(errors.volumeM3)}
                    aria-describedby={errors.volumeM3 ? 'volumeM3-error' : undefined}
                    disabled={submitting}
                  />
                  <span className={styles.unitAddon} aria-hidden="true">
                    m³
                  </span>
                </div>
                {errors.volumeM3 && (
                  <p id="volumeM3-error" className={styles.fieldError} role="alert">
                    {ERROR_MESSAGE[errors.volumeM3] ?? errors.volumeM3}
                  </p>
                )}
              </div>

              <div className={styles.field}>
                <label htmlFor="totalValueLkr" className={styles.label}>
                  Total contract value <span className={styles.required}>*</span> {/* TODO:i18n */}
                </label>
                <div
                  className={`${styles.inputGroup} ${errors.totalValueLkr ? styles.inputGroupError : ''}`}
                >
                  <span className={styles.unitAddonLeft} aria-hidden="true">
                    LKR
                  </span>
                  <input
                    id="totalValueLkr"
                    type="number"
                    min="0"
                    step="1"
                    className={`${styles.groupInput} ${styles.mono}`}
                    placeholder="0"
                    value={values.totalValueLkr}
                    onChange={(e) => updateField('totalValueLkr', e.target.value)}
                    onBlur={() => handleBlur('totalValueLkr')}
                    aria-invalid={Boolean(errors.totalValueLkr)}
                    aria-describedby={
                      errors.totalValueLkr ? 'totalValueLkr-error' : 'value-rate-hint'
                    }
                    disabled={submitting}
                  />
                </div>
                {errors.totalValueLkr ? (
                  <p id="totalValueLkr-error" className={styles.fieldError} role="alert">
                    {ERROR_MESSAGE[errors.totalValueLkr] ?? errors.totalValueLkr}
                  </p>
                ) : (
                  <p id="value-rate-hint" className={styles.helperText}>
                    {unitRateLkr !== null
                      ? `Calculated rate: ${formatLkr(unitRateLkr)} / m³`
                      : 'Unit rate per m³ calculates automatically.'}{' '}
                    {/* TODO:i18n */}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Form Footer Actions */}
          <footer className={styles.actions}>
            <p className={styles.requiredNote}>
              <span className={styles.required}>*</span> Required fields {/* TODO:i18n */}
            </p>
            <div className={styles.actionButtons}>
              <Button
                type="button"
                variant="secondary"
                onClick={handleRequestCancel}
                disabled={submitting}
              >
                Cancel {/* TODO:i18n */}
              </Button>
              <Button type="submit" leftIcon={<Icon name="plus" />} loading={submitting}>
                Create export order {/* TODO:i18n */}
              </Button>
            </div>
          </footer>
        </form>

        {/* Right: Live Order Summary & BR-12 Compliance Sidebar */}
        <aside className={styles.sidebar} aria-label="Order summary and compliance">
          <div className={styles.summaryCard}>
            <div className={styles.summaryHead}>
              <h2 className={styles.summaryTitle}>Order Summary {/* TODO:i18n */}</h2>
              <span className={`${styles.badge} ${styles.statusDraft}`}>Draft</span>
            </div>

            <dl className={styles.summaryList}>
              <div className={styles.summaryRow}>
                <dt>Customer</dt>
                <dd>{values.customerName.trim() || 'Not specified'}</dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Destination</dt>
                <dd className={styles.summaryCountry}>
                  {values.destinationCountry.trim() ? (
                    <>
                      <Icon name="arrowUpRight" size={14} />
                      {values.destinationCountry.trim()}
                    </>
                  ) : (
                    'Not specified'
                  )}
                </dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Order date</dt>
                <dd className={styles.mono}>{formatPreviewDate(values.orderDate)}</dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Volume</dt>
                <dd className={styles.mono}>
                  {hasValidVolume ? `${parsedVolume.toFixed(2)} m³` : '0.00 m³'}
                </dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>Avg. unit rate</dt>
                <dd className={styles.mono}>
                  {unitRateLkr !== null ? `${formatLkr(unitRateLkr)} / m³` : '—'}
                </dd>
              </div>
            </dl>

            <div className={styles.summaryTotal}>
              <span>Estimated total</span>
              <strong className={styles.totalAmount}>
                {hasValidValue ? formatLkr(parsedValue) : 'LKR 0'}
              </strong>
            </div>
          </div>

          
        </aside>
      </div>
    </section>
  );
}