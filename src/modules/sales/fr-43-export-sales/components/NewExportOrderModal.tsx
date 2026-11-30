'use client';

/**
 * FR-43 Export Sales - New Export Order modal popup.
 * Matches TimberTrack's standard modal pattern (stepper + numbered section cards).
 * All text strings are marked with TODO:i18n for the translation pass (WR-08).
 */
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { validateExportSaleCreate } from '../schemas/export-sales.schema';
import type { FieldErrors } from '../schemas/export-sales.schema';
import type { ExportSaleCreateInput } from '../types/export-sales.types';

import styles from './NewExportOrderModal.module.css';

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

type ModalStep = 1 | 2;

interface FormValues {
  customerName: string;
  destinationCountry: string;
  volumeM3: string;
  totalValueLkr: string;
  orderDate: string;
}

interface NewExportOrderModalProps {
  nextReference: string;
  submitting: boolean;
  submitError: unknown;
  onSubmit: (input: ExportSaleCreateInput) => Promise<unknown>;
  onClose: () => void;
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

export function NewExportOrderModal({
  nextReference,
  submitting,
  submitError,
  onSubmit,
  onClose,
}: NewExportOrderModalProps) {
  const initialDate = useMemo(() => getTodayIsoDate(), []);

  const [step, setStep] = useState<ModalStep>(1);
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

  /* Lock background scroll and allow Escape to close */
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) {
        if (isDirty) {
          setConfirmDiscard(true);
        } else {
          onClose();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDirty, onClose, submitting]);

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

  function handleRequestClose() {
    if (submitting) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  function validateAll(): ExportSaleCreateInput | null {
    const payload = buildPayload(values);
    const validationErrors = validateExportSaleCreate(payload);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return null;
    }
    return payload;
  }

  function handleContinue() {
    setConfirmDiscard(false);
    if (validateAll()) {
      setStep(2);
    }
  }

  async function submitOrder() {
    setConfirmDiscard(false);
    const payload = validateAll();
    if (!payload) {
      setStep(1);
      return;
    }

    try {
      await onSubmit(payload);
    } catch {
      // Error state is handled by useExportSales
    }
  }

  async function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === 1) {
      handleContinue();
      return;
    }
    await submitOrder();
  }

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleRequestClose();
      }}
      role="presentation"
    >
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-export-order-modal-title"
      >
        {/* ── Modal Header ── */}
        <header className={styles.header}>
          <div className={styles.headerText}>
            <p className={styles.kicker}>EXPORT SALES · FR-43</p>
            <h2 id="new-export-order-modal-title" className={styles.title}>
              New Export Order {/* TODO:i18n exportSales.newOrderTitle */}
            </h2>
            <p className={styles.subtitle}>
              Complete buyer, destination, and timber valuation details. {/* TODO:i18n */}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRequestClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            ×
          </Button>
        </header>

        {/* ── Stepper Bar ── */}
        <div className={styles.stepper} aria-label="Progress">
          <div className={`${styles.stepItem} ${step === 1 ? styles.stepActive : styles.stepDone}`}>
            <span className={styles.stepCircle}>{step > 1 ? '✓' : '1'}</span>
            <span className={styles.stepLabel}>Order Information {/* TODO:i18n */}</span>
          </div>
          <span className={styles.stepLine} aria-hidden="true" />
          <div className={`${styles.stepItem} ${step === 2 ? styles.stepActive : ''}`}>
            <span className={styles.stepCircle}>2</span>
            <span className={styles.stepLabel}>Review &amp; BR-12 {/* TODO:i18n */}</span>
          </div>
        </div>

        {/* ── Scrollable Body ── */}
        <form id="new-export-order-form" className={styles.body} onSubmit={handleFormSubmit} noValidate>
          {confirmDiscard && (
            <div className={styles.discardBar} role="alert">
              <div className={styles.discardText}>
                <Icon name="warning" size={16} />
                <span>Discard unsaved order details? {/* TODO:i18n */}</span>
              </div>
              <div className={styles.discardActions}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmDiscard(false)}
                >
                  Keep editing
                </Button>
                <Button type="button" variant="danger" size="sm" onClick={onClose}>
                  Discard
                </Button>
              </div>
            </div>
          )}

          {Boolean(submitError) && (
            <p role="alert" className={styles.submitError}>
              Could not create export order. Please try again. {/* TODO:i18n */}
            </p>
          )}

          {step === 1 ? (
            <>
              {/* Section 01: Order & Buyer Information */}
              <section className={styles.sectionCard}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionBadge}>01</span>
                  <h3 className={styles.sectionTitle}>Order &amp; Buyer Information {/* TODO:i18n */}</h3>
                </div>

                <div className={styles.grid}>
                  <div className={styles.field}>
                    <label htmlFor="orderReference" className={styles.label}>
                      Order Reference <span className={styles.required}>*</span>
                    </label>
                    <input
                      id="orderReference"
                      type="text"
                      className={`${styles.input} ${styles.inputReadonly} ${styles.mono}`}
                      value={nextReference}
                      readOnly
                      aria-readonly="true"
                    />
                    <p className={styles.helperText}>Generated automatically. {/* TODO:i18n */}</p>
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="orderDate" className={styles.label}>
                      Order Date <span className={styles.required}>*</span> {/* TODO:i18n */}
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

                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label htmlFor="customerName" className={styles.label}>
                      Customer Name <span className={styles.required}>*</span> {/* TODO:i18n */}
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

                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label htmlFor="destinationCountry" className={styles.label}>
                      Destination Country <span className={styles.required}>*</span> {/* TODO:i18n */}
                    </label>
                    <input
                      id="destinationCountry"
                      type="text"
                      list="modal-export-destinations"
                      autoComplete="country-name"
                      className={`${styles.input} ${errors.destinationCountry ? styles.inputError : ''}`}
                      placeholder="Select or type country (e.g. UAE, UK, Germany)" /* TODO:i18n */
                      value={values.destinationCountry}
                      onChange={(e) => updateField('destinationCountry', e.target.value)}
                      onBlur={() => handleBlur('destinationCountry')}
                      aria-invalid={Boolean(errors.destinationCountry)}
                      aria-describedby={
                        errors.destinationCountry ? 'destinationCountry-error' : undefined
                      }
                      disabled={submitting}
                    />
                    <datalist id="modal-export-destinations">
                      {COMMON_DESTINATIONS.map((country) => (
                        <option key={country} value={country} />
                      ))}
                    </datalist>
                    {errors.destinationCountry && (
                      <p id="destinationCountry-error" className={styles.fieldError} role="alert">
                        {ERROR_MESSAGE[errors.destinationCountry] ?? errors.destinationCountry}
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Section 02: Timber Volume & Valuation */}
              <section className={styles.sectionCard}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionBadge}>02</span>
                  <h3 className={styles.sectionTitle}>Timber Volume &amp; Valuation {/* TODO:i18n */}</h3>
                </div>

                <div className={styles.grid}>
                  <div className={styles.field}>
                    <label htmlFor="volumeM3" className={styles.label}>
                      Volume (m³) <span className={styles.required}>*</span> {/* TODO:i18n */}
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
                      Total Value (LKR) <span className={styles.required}>*</span> {/* TODO:i18n */}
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
                          errors.totalValueLkr ? 'totalValueLkr-error' : 'modal-rate-hint'
                        }
                        disabled={submitting}
                      />
                    </div>
                    {errors.totalValueLkr ? (
                      <p id="totalValueLkr-error" className={styles.fieldError} role="alert">
                        {ERROR_MESSAGE[errors.totalValueLkr] ?? errors.totalValueLkr}
                      </p>
                    ) : (
                      <p id="modal-rate-hint" className={styles.helperText}>
                        {unitRateLkr !== null
                          ? `Avg. rate: ${formatLkr(unitRateLkr)} / m³`
                          : 'Unit rate calculates automatically.'}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            </>
          ) : (
            <>
              {/* Step 2: Review Summary */}
              <section className={styles.sectionCard}>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionBadge}>01</span>
                  <h3 className={styles.sectionTitle}>Order Summary {/* TODO:i18n */}</h3>
                </div>

                <dl className={styles.summaryList}>
                  <div className={styles.summaryRow}>
                    <dt>Reference</dt>
                    <dd className={styles.mono}>{nextReference}</dd>
                  </div>
                  <div className={styles.summaryRow}>
                    <dt>Customer</dt>
                    <dd>{values.customerName.trim()}</dd>
                  </div>
                  <div className={styles.summaryRow}>
                    <dt>Destination</dt>
                    <dd className={styles.summaryCountry}>
                      <Icon name="arrowUpRight" size={14} />
                      {values.destinationCountry.trim()}
                    </dd>
                  </div>
                  <div className={styles.summaryRow}>
                    <dt>Order date</dt>
                    <dd className={styles.mono}>{formatPreviewDate(values.orderDate)}</dd>
                  </div>
                  <div className={styles.summaryRow}>
                    <dt>Timber volume</dt>
                    <dd className={styles.mono}>
                      {hasValidVolume ? `${parsedVolume.toFixed(2)} m³` : '0.00 m³'}
                    </dd>
                  </div>
                  {unitRateLkr !== null && (
                    <div className={styles.summaryRow}>
                      <dt>Avg. unit rate</dt>
                      <dd className={styles.mono}>{formatLkr(unitRateLkr)} / m³</dd>
                    </div>
                  )}
                  <div className={styles.summaryRow}>
                    <dt>Initial status</dt>
                    <dd>
                      <span className={`${styles.badge} ${styles.statusDraft}`}>Draft</span>
                    </dd>
                  </div>
                </dl>

                <div className={styles.summaryTotal}>
                  <span>Total contract value</span>
                  <strong className={styles.totalAmount}>
                    {hasValidValue ? formatLkr(parsedValue) : 'LKR 0'}
                  </strong>
                </div>
              </section>

              {/* Step 2: BR-12 Compliance Notice */}
              <section className={styles.complianceCard}>
                <div className={styles.complianceHead}>
                  <Icon name="warning" size={16} />
                  <h3 className={styles.complianceTitle}>BR-12 Export Compliance {/* TODO:i18n */}</h3>
                </div>
                <p className={styles.complianceText}>
                  This order will be created with{' '}
                  <span className={`${styles.badge} ${styles.docMissing}`}>Missing</span> documents
                  and cannot be dispatched until the following permits are approved:
                </p>
                <ul className={styles.checklist}>
                  <li>Forest Department Export Permit</li>
                  <li>Customs Declaration (CusDec)</li>
                  <li>Phytosanitary / Timber Clearance Certificate</li>
                </ul>
              </section>
            </>
          )}
        </form>

        {/* ── Sticky Modal Footer ── */}
        <footer className={styles.footer}>
          <Button
            type="button"
            variant="ghost"
            onClick={handleRequestClose}
            disabled={submitting}
          >
            Cancel {/* TODO:i18n */}
          </Button>

          <div className={styles.footerRight}>
            {step === 1 ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={submitOrder}
                  disabled={submitting}
                >
                  Save as Draft {/* TODO:i18n */}
                </Button>
                <Button type="submit" form="new-export-order-form" disabled={submitting}>
                  Continue {/* TODO:i18n */}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setStep(1)}
                  disabled={submitting}
                >
                  Back {/* TODO:i18n */}
                </Button>
                <Button
                  type="submit"
                  form="new-export-order-form"
                  leftIcon={<Icon name="plus" />}
                  loading={submitting}
                >
                  Create Export Order {/* TODO:i18n */}
                </Button>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}