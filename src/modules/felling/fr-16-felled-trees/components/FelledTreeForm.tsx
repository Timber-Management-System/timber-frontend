'use client';

import { useState, type FormEvent } from 'react';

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
      return 'This field is required.';
    }

    if (error === 'validation.positiveNumber') {
      return 'Enter a number greater than zero.';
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
      setSubmitError('Unable to save the record. Please try again.');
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
      eyebrow="Felling Operations"
      title={mode === 'add' ? 'Add Felled Tree' : 'Edit Felled Tree'}
      description="Enter and review the felling record details."
      closeLabel="Close"
      dismissible={!submitting}
      subheader={
        <Stepper
          steps={STEPS}
          current={step}
          label="Form progress"
          completedLabel="Completed"
          onStepClick={
            submitting
              ? undefined
              : (index) => {
                  if (index < step) setStep(index);
                }
          }
        />
      }
      footerStart={
        <Button
          variant="ghost"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
      }
      footer={
        <>
          {step > 0 && (
            <Button
              variant="secondary"
              onClick={() => setStep((previous) => previous - 1)}
              disabled={submitting}
            >
              Back
            </Button>
          )}

          <Button
            type="submit"
            form={FORM_ID}
            loading={submitting}
            disabled={submitting}
          >
            {step < 2
              ? 'Continue'
              : mode === 'add'
                ? 'Save Record'
                : 'Save Changes'}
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
          <FormSection number="01" title="Record Information">
            <TextField
              label="Felling Date"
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
              label="Felling Team"
              value={values.fellingTeam}
              onChange={(e) =>
                handleChange('fellingTeam', e.target.value)
              }
              error={errorText('fellingTeam')}
              required
            />

            <TextField
              label="Site / Location"
              value={values.siteLocation}
              onChange={(e) =>
                handleChange('siteLocation', e.target.value)
              }
              error={errorText('siteLocation')}
              required
            />

            <TextField
              label="Tree ID"
              value={values.treeId}
              onChange={(e) =>
                handleChange('treeId', e.target.value)
              }
              error={errorText('treeId')}
              required
            />

            <TextField
              label="Permit ID"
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
          <FormSection number="02" title="Felling Details">
            <SelectField
              label="Felling Status"
              options={[
                { value: 'PENDING', label: 'Pending' },
                { value: 'COMPLETED', label: 'Completed' },
              ]}
              value={values.status}
              onChange={(e) =>
                handleChange('status', e.target.value as FellingStatus)
              }
              error={errorText('status')}
              required
            />

            <TextField
              label="Actual Length (m)"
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
              label="Actual Diameter (cm)"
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
                label="Remarks (Optional)"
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
            title="Review Record"
            description="Check the details before saving."
            columns={1}
          >
            <dl className={styles.reviewGrid}>
              {[
                ['Felling Date', values.fellingDate],
                ['Felling Team', values.fellingTeam],
                ['Site / Location', values.siteLocation],
                ['Tree ID', values.treeId],
                ['Permit ID', values.permitId],
                [
                  'Felling Status',
                  values.status === 'COMPLETED'
                    ? 'Completed'
                    : 'Pending',
                ],
                ['Actual Length', `${values.actualLength} m`],
                ['Actual Diameter', `${values.actualDiameter} cm`],
                ['Remarks', values.remarks || '—'],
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