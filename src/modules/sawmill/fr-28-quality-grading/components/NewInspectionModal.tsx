'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { WizardState } from '../hooks/useQualityInspections';
import { useDialog } from '../hooks/useDialog';
import type { InspectionFormData, InspectionMasterData, ProductionBatchOption } from '../types';
import { WIZARD_STEPS } from '../utils/inspection-options';
import { DefectsResultStep } from './DefectsResultStep';
import { InspectionInformationStep } from './InspectionInformationStep';
import { Glyph } from './InspectionIcons';
import { QualityAssessmentStep } from './QualityAssessmentStep';

import styles from '../styles/quality-grading.module.css';

interface NewInspectionModalProps {
  wizard: WizardState;
  dirty: boolean;
  masterData: InspectionMasterData;
  batchOptions: ProductionBatchOption[];
  onChange: (patch: Partial<InspectionFormData>) => void;
  onNext: () => void;
  onBack: () => void;
  /** Close and discard the wizard (after the user confirmed, if there were unsaved changes). */
  onCancel: () => void;
  onSaveDraft: () => void;
  onSubmit: () => void;
}

/** Three-step wizard (Information → Assessment → Defects & Result) shown in a centred modal. */
export function NewInspectionModal({
  wizard,
  dirty,
  masterData,
  batchOptions,
  onChange,
  onNext,
  onBack,
  onCancel,
  onSaveDraft,
  onSubmit,
}: NewInspectionModalProps) {
  const t = useT();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const { step, form, errors, busy, mode, attempt } = wizard;
  const isBusy = busy !== 'idle';

  function requestClose() {
    if (isBusy) return;
    if (confirmingDiscard) {
      setConfirmingDiscard(false);
    } else if (dirty) {
      setConfirmingDiscard(true);
    } else {
      onCancel();
    }
  }
  useDialog(dialogRef, requestClose);

  // New step → start at the top of the form.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [step]);

  // A failed Continue / Submit → focus the first invalid field (once per attempt, not while typing).
  useEffect(() => {
    if (attempt === 0) return;
    bodyRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [attempt]);

  return createPortal(
    <div className={styles.overlay} onMouseDown={(event) => event.target === event.currentTarget && requestClose()}>
      <div
        ref={dialogRef}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className={styles.modalHeader} inert={confirmingDiscard}>
          <div>
            <p className={styles.kicker}>{t('qualityGrading.wizard.kicker')}</p>
            <h2 id={titleId} className={styles.modalTitle}>
              {t(mode === 'draft' ? 'qualityGrading.wizard.titleDraft' : mode === 'edit' ? 'qualityGrading.wizard.titleEdit' : 'qualityGrading.wizard.titleNew')}
            </h2>
            <p className={styles.modalSubtitle}>{t('qualityGrading.wizard.subtitle')}</p>
          </div>
          <button type="button" className={styles.iconButton} onClick={requestClose} aria-label={t('qualityGrading.wizard.closeAria')}>
            <Glyph name="close" size={16} />
          </button>
        </header>

        <nav className={styles.stepper} aria-label={t('qualityGrading.wizard.progressAria')} inert={confirmingDiscard}>
          <ol className={styles.stepList}>
            {WIZARD_STEPS.map((item) => {
              const state = item.step < step ? 'done' : item.step === step ? 'current' : 'todo';
              return (
                <li
                  key={item.step}
                  className={`${styles.stepItem} ${styles[`step_${state}`]}`}
                  aria-current={state === 'current' ? 'step' : undefined}
                >
                  <span className={styles.stepCircle} aria-hidden="true">
                    {state === 'done' ? <Glyph name="tick" size={13} strokeWidth={3} /> : item.step}
                  </span>
                  <span className={styles.stepLabel}>{t(`qualityGrading.wizard.step${item.step}`)}</span>
                  {state === 'done' && <span className={styles.srOnly}> ({t('common.completed')})</span>}
                </li>
              );
            })}
          </ol>
        </nav>

        <div ref={bodyRef} className={styles.modalBody} inert={confirmingDiscard}>
          {Object.keys(errors).length > 0 && (
            <p className={styles.formAlert} role="alert">
              <Icon name="warning" size={16} />
              {t('qualityGrading.wizard.formAlert')}
            </p>
          )}
          {step === 1 && (
            <InspectionInformationStep
              form={form}
              errors={errors}
              masterData={masterData}
              batchOptions={batchOptions}
              onChange={onChange}
            />
          )}
          {step === 2 && <QualityAssessmentStep form={form} errors={errors} onChange={onChange} />}
          {step === 3 && <DefectsResultStep form={form} errors={errors} onChange={onChange} />}
        </div>

        <footer className={styles.modalFooter} inert={confirmingDiscard}>
          <Button variant="ghost" onClick={requestClose} disabled={isBusy}>
            {t('common.cancel')}
          </Button>
          <div className={styles.footerActions}>
            {mode !== 'edit' && (
              <Button variant="secondary" onClick={onSaveDraft} loading={busy === 'draft'} disabled={isBusy}>
                {t('common.saveDraft')}
              </Button>
            )}
            {step > 1 && (
              <Button variant="secondary" onClick={onBack} disabled={isBusy}>
                {t('common.back')}
              </Button>
            )}
            {step < 3 ? (
              <Button onClick={onNext} disabled={isBusy}>
                {t('common.continue')}
              </Button>
            ) : (
              <Button onClick={onSubmit} loading={busy === 'submit'} disabled={isBusy}>
                {mode === 'edit' ? t('qualityGrading.wizard.update') : t('qualityGrading.wizard.submit')}
              </Button>
            )}
          </div>
        </footer>

        {confirmingDiscard && (
          <div className={styles.confirmLayer}>
            <div
              className={styles.confirmBox}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={`${titleId}-confirm`}
            >
              <h3 id={`${titleId}-confirm`} className={styles.confirmTitle}>
                {t('qualityGrading.wizard.discardTitle')}
              </h3>
              <p className={styles.confirmText}>
                {t('qualityGrading.wizard.discardText')}
              </p>
              <div className={styles.confirmActions}>
                <Button variant="secondary" onClick={() => setConfirmingDiscard(false)} autoFocus>
                  {t('qualityGrading.wizard.keepEditing')}
                </Button>
                <Button variant="danger" onClick={onCancel}>
                  {t('qualityGrading.wizard.discard')}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
