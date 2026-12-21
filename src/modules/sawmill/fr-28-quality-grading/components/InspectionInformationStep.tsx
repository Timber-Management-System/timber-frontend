import type { FormErrors, InspectionFormData, InspectionMasterData, ProductionBatchOption } from '../types';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';
import { applyBatchToForm } from '../utils/inspection-helpers';
import { FormField } from './FormField';

import styles from '../styles/quality-grading.module.css';

interface InspectionInformationStepProps {
  form: InspectionFormData;
  errors: FormErrors;
  masterData: InspectionMasterData;
  /** Batches that can still be inspected (plus the one already on the form). */
  batchOptions: ProductionBatchOption[];
  onChange: (patch: Partial<InspectionFormData>) => void;
}

/** A select's options, always including the value already on the form (e.g. from a saved draft). */
function withCurrent(options: readonly string[], current: string): string[] {
  return current && !options.includes(current) ? [...options, current] : [...options];
}

function SelectOptions({ options }: { options: readonly string[] }) {
  const t = useT();
  return (
    <>
      <option value="">{t('qualityGrading.field.selectPlaceholder')}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </>
  );
}

/** Wizard step 1: sections 01 (Inspection Information) and 02 (Timber Information). */
export function InspectionInformationStep({
  form,
  errors,
  masterData,
  batchOptions,
  onChange,
}: InspectionInformationStepProps) {
  const t = useT();
  const orderIds = withCurrent(
    [...new Set(batchOptions.map((batch) => batch.productionOrderId))],
    form.productionOrderId,
  );
  const batchesForOrder = batchOptions.filter(
    (batch) => !form.productionOrderId || batch.productionOrderId === form.productionOrderId,
  );
  const batchIds = withCurrent(
    batchesForOrder.map((batch) => batch.productionBatchId),
    form.productionBatchId,
  );

  function handleOrderChange(productionOrderId: string) {
    const stillMatches = batchOptions.some(
      (batch) => batch.productionBatchId === form.productionBatchId && batch.productionOrderId === productionOrderId,
    );
    onChange(stillMatches ? { productionOrderId } : { productionOrderId, productionBatchId: '' });
  }

  function handleBatchChange(productionBatchId: string) {
    const batch = batchOptions.find((option) => option.productionBatchId === productionBatchId);
    // Picking a batch fills in its timber details; every field can still be edited afterwards.
    onChange(batch ? applyBatchToForm(batch) : { productionBatchId });
  }

  return (
    <>
      <section className={styles.formSection} aria-labelledby="qi-sec-01">
        <h3 id="qi-sec-01" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>01</span>
          {t('qualityGrading.section.info')}
        </h3>
        <div className={styles.formGrid}>
          <FormField label={t('qualityGrading.field.inspectionId')} error={errors.inspectionId} hint={t('qualityGrading.field.inspectionIdHint')} required>
            {(control) => (
              <input {...control} className={`${styles.control} ${styles.mono}`} value={form.inspectionId} readOnly />
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.inspectionDate')} error={errors.inspectionDate} required>
            {(control) => (
              <input
                {...control}
                type="date"
                className={styles.control}
                value={form.inspectionDate}
                onChange={(event) => onChange({ inspectionDate: event.target.value })}
              />
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.inspector')} error={errors.inspector} required>
            {(control) => (
              <select
                {...control}
                className={styles.control}
                value={form.inspector}
                onChange={(event) => onChange({ inspector: event.target.value })}
              >
                <SelectOptions options={withCurrent(masterData.inspectors, form.inspector)} />
              </select>
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.productionOrderId')} error={errors.productionOrderId} required>
            {(control) => (
              <select
                {...control}
                className={styles.control}
                value={form.productionOrderId}
                onChange={(event) => handleOrderChange(event.target.value)}
              >
                <SelectOptions options={orderIds} />
              </select>
            )}
          </FormField>

          <FormField
            label={t('qualityGrading.field.productionBatchId')}
            error={errors.productionBatchId}
            hint={t('qualityGrading.field.productionBatchHint')}
            required
            wide
          >
            {(control) => (
              <select
                {...control}
                className={styles.control}
                value={form.productionBatchId}
                onChange={(event) => handleBatchChange(event.target.value)}
              >
                <SelectOptions options={batchIds} />
              </select>
            )}
          </FormField>
        </div>
      </section>

      <section className={styles.formSection} aria-labelledby="qi-sec-02">
        <h3 id="qi-sec-02" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>02</span>
          {t('qualityGrading.section.timber')}
        </h3>
        <div className={styles.formGrid}>
          <FormField label={t('qualityGrading.field.timberBatchId')} error={errors.timberBatchId} required>
            {(control) => (
              <input
                {...control}
                className={`${styles.control} ${styles.mono}`}
                value={form.timberBatchId}
                onChange={(event) => onChange({ timberBatchId: event.target.value })}
                placeholder={t('qualityGrading.field.timberBatchPlaceholder')}
                autoComplete="off"
              />
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.species')} error={errors.species} required>
            {(control) => (
              <select
                {...control}
                className={styles.control}
                value={form.species}
                onChange={(event) => onChange({ species: event.target.value })}
              >
                <SelectOptions options={withCurrent(masterData.species, form.species)} />
              </select>
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.timberType')} error={errors.timberType} required>
            {(control) => (
              <select
                {...control}
                className={styles.control}
                value={form.timberType}
                onChange={(event) => onChange({ timberType: event.target.value })}
              >
                <SelectOptions options={withCurrent(masterData.timberTypes, form.timberType)} />
              </select>
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.dimensions')} error={errors.dimensions} required>
            {(control) => (
              <input
                {...control}
                className={styles.control}
                value={form.dimensions}
                onChange={(event) => onChange({ dimensions: event.target.value })}
                placeholder={t('qualityGrading.field.dimensionsPlaceholder')}
                autoComplete="off"
              />
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.quantity')} error={errors.quantity} hint={t('qualityGrading.field.quantityHint')} required>
            {(control) => (
              <input
                {...control}
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                className={styles.control}
                value={form.quantity}
                onChange={(event) => onChange({ quantity: event.target.value })}
              />
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.volume')} error={errors.volume} required>
            {(control) => (
              <input
                {...control}
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                className={styles.control}
                value={form.volume}
                onChange={(event) => onChange({ volume: event.target.value })}
              />
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.storageLocation')} error={errors.storageLocation} required wide>
            {(control) => (
              <select
                {...control}
                className={styles.control}
                value={form.storageLocation}
                onChange={(event) => onChange({ storageLocation: event.target.value })}
              >
                <SelectOptions options={withCurrent(masterData.storageLocations, form.storageLocation)} />
              </select>
            )}
          </FormField>
        </div>
      </section>
    </>
  );
}
