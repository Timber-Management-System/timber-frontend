'use client';

/**
 * FR-43 Export Sales - 3-step form body (Order & Shipping, Timber & Valuation, Review).
 * During REVISION_REQUIRED, non-permitted fields render disabled with an explicit lock hint.
 */
import { Callout } from '@/shared/components/ui/Callout';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { NAME_MAX, NOTE_MAX, STEP_FIELDS } from '../../schemas/export-sales.schema';
import type { ExportSaleFormValues, ExportSaleItem, RevisionEditableField } from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';
import { formatMoney } from '../status';

import {
  CONTAINER_OPTIONS,
  CURRENCY_OPTIONS,
  DESTINATION_OPTIONS,
  INCOTERM_OPTIONS,
  SPECIES_GRADE_OPTIONS,
  blockInvalidNumericKey,
} from './export-sales.options';

const LAST_STEP = STEP_FIELDS.length - 1;

export function ExportSaleFormSteps({
  step,
  item,
  inRevision,
  values,
  minOrderDate,
  maxOrderDate,
  minEtdDate,
  isFieldLocked,
  onFieldChange,
  errorText,
}: {
  step: number;
  item?: ExportSaleItem;
  inRevision: boolean;
  values: ExportSaleFormValues;
  minOrderDate: string;
  maxOrderDate?: string;
  minEtdDate?: string;
  isFieldLocked: (field: RevisionEditableField) => boolean;
  onFieldChange: (field: RevisionEditableField) => (e: { target: { value: string } }) => void;
  errorText: (field: RevisionEditableField) => string | undefined;
}) {
  const t = useT();
  const locale = useLocale();

  const parsedVolume = Number(values.volumeM3);
  const parsedValue = Number(values.totalValue);
  const hasValidVolume = values.volumeM3.trim() !== '' && Number.isFinite(parsedVolume) && parsedVolume > 0;
  const hasValidValue = values.totalValue.trim() !== '' && Number.isFinite(parsedValue) && parsedValue > 0;
  const unitRate = hasValidVolume && hasValidValue ? parsedValue / parsedVolume : null;

  const lockedHint = (field: RevisionEditableField, normalHint?: string): string | undefined =>
    inRevision && isFieldLocked(field) ? t('exportSales.lockedFieldHint') : normalHint;

  if (step === 0) {
    return (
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
            max={maxOrderDate}
            value={values.orderDate}
            onChange={onFieldChange('orderDate')}
            error={errorText('orderDate')}
            hint={lockedHint('orderDate')}
            disabled={isFieldLocked('orderDate')}
            required={!isFieldLocked('orderDate')}
            autoFocus={!isFieldLocked('orderDate')}
          />
          <TextField
            label={t('exportSales.field.etd')}
            type="date"
            min={minEtdDate}
            value={values.etd}
            onChange={onFieldChange('etd')}
            error={errorText('etd')}
            hint={lockedHint('etd', t('exportSales.etdHint'))}
            disabled={isFieldLocked('etd')}
            required={!isFieldLocked('etd')}
          />
          <SelectField
            label={t('exportSales.field.container')}
            options={CONTAINER_OPTIONS}
            value={values.container}
            onChange={onFieldChange('container')}
            hint={lockedHint('container')}
            disabled={isFieldLocked('container')}
          />
        </FormSection>

        <FormSection number="02" title={t('exportSales.section.buyer')}>
          <TextField
            label={t('exportSales.field.customerName')}
            value={values.customerName}
            onChange={onFieldChange('customerName')}
            error={errorText('customerName')}
            hint={lockedHint('customerName', `${values.customerName.trim().length} / ${NAME_MAX}`)}
            disabled={isFieldLocked('customerName')}
            required={!isFieldLocked('customerName')}
          />
          <SelectField
            label={t('exportSales.field.destinationCountry')}
            options={DESTINATION_OPTIONS}
            placeholder={t('exportSales.selectDestination')}
            value={values.destinationCountry}
            onChange={onFieldChange('destinationCountry')}
            error={errorText('destinationCountry')}
            hint={lockedHint('destinationCountry')}
            disabled={isFieldLocked('destinationCountry')}
            required={!isFieldLocked('destinationCountry')}
          />
          <FullWidth>
            <SelectField
              label={t('exportSales.field.incoterm')}
              options={INCOTERM_OPTIONS}
              placeholder={t('exportSales.selectIncoterm')}
              value={values.incoterm}
              onChange={onFieldChange('incoterm')}
              error={errorText('incoterm')}
              hint={lockedHint('incoterm')}
              disabled={isFieldLocked('incoterm')}
              required={!isFieldLocked('incoterm')}
            />
          </FullWidth>
        </FormSection>
      </>
    );
  }

  if (step === 1) {
    const valueHint =
      unitRate !== null
        ? t('exportSales.unitRateHint', { rate: formatMoney(unitRate, values.currency) })
        : t('exportSales.unitRateAutoHint');

    return (
      <FormSection number="03" title={t('exportSales.section.valuation')}>
        <SelectField
          label={t('exportSales.field.speciesGrade')}
          options={SPECIES_GRADE_OPTIONS}
          placeholder={t('exportSales.selectSpeciesGrade')}
          value={values.speciesGrade}
          onChange={onFieldChange('speciesGrade')}
          error={errorText('speciesGrade')}
          hint={lockedHint('speciesGrade')}
          disabled={isFieldLocked('speciesGrade')}
          required={!isFieldLocked('speciesGrade')}
        />
        <SelectField
          label={t('exportSales.field.currency')}
          options={CURRENCY_OPTIONS}
          value={values.currency}
          onChange={onFieldChange('currency')}
          hint={lockedHint('currency')}
          disabled={isFieldLocked('currency')}
          required={!isFieldLocked('currency')}
        />
        <TextField
          label={t('exportSales.field.volumeM3')}
          type="number"
          inputMode="decimal"
          min={0.01}
          step="0.01"
          value={values.volumeM3}
          onChange={onFieldChange('volumeM3')}
          onKeyDown={blockInvalidNumericKey}
          error={errorText('volumeM3')}
          hint={lockedHint('volumeM3', t('exportSales.volumeBasisHint'))}
          disabled={isFieldLocked('volumeM3')}
          required={!isFieldLocked('volumeM3')}
          autoFocus={!isFieldLocked('volumeM3')}
        />
        <TextField
          label={t('exportSales.field.totalValue', { currency: values.currency })}
          type="number"
          inputMode="decimal"
          min={1}
          step="0.01"
          value={values.totalValue}
          onChange={onFieldChange('totalValue')}
          onKeyDown={blockInvalidNumericKey}
          error={errorText('totalValue')}
          hint={lockedHint('totalValue', valueHint)}
          disabled={isFieldLocked('totalValue')}
          required={!isFieldLocked('totalValue')}
        />
        <FullWidth>
          <TextField
            label={t('exportSales.field.note')}
            value={values.note}
            onChange={onFieldChange('note')}
            error={errorText('note')}
            hint={lockedHint('note', `${values.note.trim().length} / ${NOTE_MAX}`)}
            disabled={isFieldLocked('note')}
          />
        </FullWidth>
      </FormSection>
    );
  }

  if (step === LAST_STEP) {
    return (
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
              [t('exportSales.field.contractValue'), hasValidValue ? formatMoney(parsedValue, values.currency) : '—'],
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

        <Callout tone="warn">
          {inRevision ? t('exportSales.revisionReviewNotice') : t('exportSales.br12ReviewNotice')}
        </Callout>
      </>
    );
  }

  return null;
}