'use client';

import { useState, type FormEvent } from 'react';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Stepper } from '@/shared/components/ui/Stepper';
import { TextField } from '@/shared/components/ui/TextField';

import type {
  FelledTreeCreateInput,
  FellingStatus,
} from '../types/felled-trees.types';

import { validateFelledTreeCreate } from '../schemas/felled-trees.schema';
import styles from './FelledTreeForm.module.css';

interface FelledTreeFormProps {
  initialValues?: FelledTreeCreateInput;
  onSubmit: (values: FelledTreeCreateInput) => Promise<void>;
  onCancel: () => void;
  mode: 'add' | 'edit';
}

const FORM_ID = 'felled-tree-form';

const DEFAULT_VALUES: FelledTreeCreateInput = {
  fellingDate: '',
  fellingTeam: '',
  siteLocation: '',
  treeId: '',
  permitId: '',
  actualLength: 0,
  actualDiameter: 0,
  status: 'PENDING',
  remarks: '',
};

const STEPS = [
  'Record Information',
  'Felling Details',
  'Review',
];

const STEP_FIELDS: (keyof FelledTreeCreateInput)[][] = [
  ['fellingDate', 'fellingTeam', 'siteLocation', 'treeId', 'permitId'],
  ['status', 'actualLength', 'actualDiameter', 'remarks'],
];

export function FelledTreeForm({
  initialValues,
  onSubmit,
  onCancel,
  mode,
}: FelledTreeFormProps) {
  const t = useT();
  const [step, setStep] = useState(0);

  const [values, setValues] = useState<FelledTreeCreateInput>({
    ...DEFAULT_VALUES,
    ...initialValues,
  });

  const [errors, setErrors] = useState<
    Partial<Record<keyof FelledTreeCreateInput, string>>
  >({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Update form values
  function handleChange<K extends keyof FelledTreeCreateInput>(
    field: K,
    value: FelledTreeCreateInput[K],
  ) {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));
  }

  // Return validation messages
  function errorText(field: keyof FelledTreeCreateInput) {
    const error = errors[field];

    if (error === 'validation.required') {
      return t('felledTrees.required');
    }

    if (error === 'validation.positiveNumber') {
      return t('felledTrees.positiveNumber');
    }

    return error;
  }

  // Validate the current step
  function nextStep() {
    const validationErrors = validateFelledTreeCreate(values);

    const currentErrors: Partial<
      Record<keyof FelledTreeCreateInput, string>
    > = {};

    for (const field of STEP_FIELDS[step] ?? []) {
      if (validationErrors[field]) {
        currentErrors[field] = validationErrors[field];
      }
    }

    setErrors(currentErrors);

    if (Object.keys(currentErrors).length === 0) {
      setStep((previous) => previous + 1);
    }
  }

  // Validate and save the record
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    if (step < 2) {
      nextStep();
      return;
    }

    const validationErrors = validateFelledTreeCreate(values);
    setErrors(validationErrors);
    setSubmitError('');

    if (Object.keys(validationErrors).length > 0) {
      const firstStep = STEP_FIELDS.findIndex((fields) =>
        fields.some((field) => validationErrors[field]),
      );

      setStep(Math.max(0, firstStep));
      return;
    }

    try {
      setSubmitting(true);

      // Send only the required form fields
      await onSubmit({
        fellingDate: values.fellingDate,
        fellingTeam: values.fellingTeam,
        siteLocation: values.siteLocation,
        treeId: values.treeId,
        permitId: values.permitId,
        status: values.status,
        actualLength: values.actualLength,
        actualDiameter: values.actualDiameter,
        remarks: values.remarks,
      });
    } catch {
      setSubmitError(t('felledTrees.submitError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onCancel}
      size="lg"
      bodyTone="sections"
      eyebrow={t("felledTrees.eyebrow")}
      title={mode === 'add' ? t('felledTrees.add') : t('felledTrees.edit')}
      description={t("felledTrees.description")}
      closeLabel={t("felledTrees.close")}
      dismissible={!submitting}
      subheader={
        <Stepper
          steps={STEPS}
          current={step}
          label={t("felledTrees.formProgress")}
          completedLabel={t("felledTrees.stepCompleted")}
          onStepClick={
            submitting
              ? undefined
              : (index) => {
                  if (index < step) setStep(index);
                }
          }
        />
      }
    
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            {t('felledTrees.cancel')}
          </Button>

          {step > 0 && (
            <Button
              variant="secondary"
              onClick={() => setStep((previous) => previous - 1)}
              disabled={submitting}
            >
              {t('felledTrees.back')}
            </Button>
          )}

          <Button
            type="submit"
            form={FORM_ID}
            loading={submitting}
            disabled={submitting}
          >
            {step < 2
              ? t('felledTrees.continue')
              : mode === 'add'
                ? t('felledTrees.saveRecord')
                : t('felledTrees.saveChanges')}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={handleSubmit}
        noValidate
        className={styles.dialogForm}
      >
        {submitError && (
          <Callout tone="crit">{submitError}</Callout>
        )}

        {step === 0 && (
          <FormSection number="01" title={t("felledTrees.recordInformation")}>
            <TextField
              label={t("felledTrees.fellingDate")}
              type="date"
              value={values.fellingDate}
              onChange={(e) =>
                handleChange('fellingDate', e.target.value)
              }
              error={errorText('fellingDate')}
              required
              autoFocus
            />

            <TextField
              label={t("felledTrees.fellingTeam")}
              value={values.fellingTeam}
              onChange={(e) =>
                handleChange('fellingTeam', e.target.value)
              }
              error={errorText('fellingTeam')}
              required
            />

            <TextField
              label={t("felledTrees.siteLocation")}
              value={values.siteLocation}
              onChange={(e) =>
                handleChange('siteLocation', e.target.value)
              }
              error={errorText('siteLocation')}
              required
            />

            <TextField
              label={t("felledTrees.treeId")}
              value={values.treeId}
              onChange={(e) =>
                handleChange('treeId', e.target.value)
              }
              error={errorText('treeId')}
              required
            />

            <TextField
              label={t("felledTrees.permitId")}
              value={values.permitId}
              onChange={(e) =>
                handleChange('permitId', e.target.value)
              }
              error={errorText('permitId')}
              required
            />
          </FormSection>
        )}

        {step === 1 && (
          <FormSection number="02" title={t("felledTrees.fellingDetails")}>
            <SelectField
              label={t("felledTrees.fellingStatus")}
              options={[
                { value: 'PENDING', label: t('felledTrees.pending') },
                { value: 'COMPLETED', label: t('felledTrees.completed') },
              ]}
              value={values.status}
              onChange={(e) =>
                handleChange('status', e.target.value as FellingStatus)
              }
              error={errorText('status')}
              required
            />

            <TextField
              label={t("felledTrees.actualLength")}
              type="number"
              min={0}
              step="any"
              value={values.actualLength || ''}
              onChange={(e) =>
                handleChange('actualLength', Number(e.target.value))
              }
              error={errorText('actualLength')}
              required
            />

            <TextField
              label={t("felledTrees.actualDiameter")}
              type="number"
              min={0}
              step="any"
              value={values.actualDiameter || ''}
              onChange={(e) =>
                handleChange('actualDiameter', Number(e.target.value))
              }
              error={errorText('actualDiameter')}
              required
            />

            <FullWidth>
              <TextField
                label={t("felledTrees.remarksOptional")}
                value={values.remarks ?? ''}
                onChange={(e) =>
                  handleChange('remarks', e.target.value)
                }
              />
            </FullWidth>
          </FormSection>
        )}

        {step === 2 && (
          <FormSection
            number="03"
            title={t("felledTrees.reviewRecord")}
            description={t("felledTrees.reviewDescription")}
            columns={1}
          >
            <dl className={styles.reviewGrid}>
              {[
                                [t('felledTrees.fellingDate'), values.fellingDate],
                [t('felledTrees.fellingTeam'), values.fellingTeam],
                [t('felledTrees.siteLocation'), values.siteLocation],
                [t('felledTrees.treeId'), values.treeId],
                [t('felledTrees.permitId'), values.permitId],
                [
                  t('felledTrees.fellingStatus'),
                  values.status === 'COMPLETED'
                    ? t('felledTrees.completed')
                    : t('felledTrees.pending'),
                ],
                [t('felledTrees.actualLength'), `${values.actualLength} m`],
                [t('felledTrees.actualDiameter'), `${values.actualDiameter} cm`],
                [t('felledTrees.remarks'), values.remarks || '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </FormSection>
        )}
      </form>
    </Dialog>
  );
}