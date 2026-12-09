'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useCaptureView } from '../hooks/useCaptureView';
import { inQueue, useFieldCapture } from '../hooks/useFieldCapture';
import { ENTRY_KINDS, type EntryKind } from '../types/offline-capture.types';

import { ConnectionBanner } from './ConnectionBanner';
import { FellingLogForm } from './FellingLogForm';
import styles from './FieldCapture.module.css';
import { LogTagForm } from './LogTagForm';
import { ViewLink } from './parts';
import { SavedOnDevice } from './SavedOnDevice';
import { TreeSurveyForm } from './TreeSurveyForm';

/** S-03.4 / S-04.1 Offline field capture: the entry form and what is saved on this device. */
export function CaptureView() {
  const t = useT();
  const { kind } = useCaptureView();
  const canCreate = usePermission('trees-felling', 'C');
  const { entries, reference, loaded, storageError } = useFieldCapture();
  const [message, setMessage] = useState<{ tone: 'ok' | 'crit'; text: string } | null>(null);
  const queued = entries.filter(inQueue).length;

  const formProps = {
    onSaved: (ref: string) => setMessage({ tone: 'ok', text: t('offlineCapture.capture.savedMsg', { ref }) }),
    onError: (code: string) => setMessage({ tone: 'crit', text: t(`offlineCapture.errors.${code}`) }),
  };

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: t('offlineCapture.breadcrumb') }, { label: t(`offlineCapture.kinds.${kind}`) }]}
        title={t('offlineCapture.title')}
        description={t('offlineCapture.description')}
        actions={
          <ViewLink view="queue" className={buttonClassName({ variant: 'secondary' })}>
            {t('offlineCapture.viewPending', { count: queued })}
          </ViewLink>
        }
      />
      <ConnectionBanner />

      {storageError && <Callout tone="crit">{t(`offlineCapture.errors.${storageError}`)}</Callout>}

      <div className={styles.captureGrid}>
        <section className={styles.formCard} aria-labelledby="fr19-form-title">
          <nav className={styles.kindTabs} aria-label={t('offlineCapture.kinds.label')}>
            {ENTRY_KINDS.map((k: EntryKind) => (
              <ViewLink
                key={k}
                view="capture"
                kind={k}
                className={[styles.kindTab, k === kind && styles.kindTabActive].filter(Boolean).join(' ')}
                aria-current={k === kind ? 'page' : undefined}
              >
                {t(`offlineCapture.kinds.${k}`)}
              </ViewLink>
            ))}
          </nav>
          <h2 id="fr19-form-title" className={styles.cardTitle}>
            {t(`offlineCapture.capture.title.${kind}`)}
          </h2>

          <div aria-live="polite" className={styles.message}>
            {message && <Callout tone={message.tone}>{message.text}</Callout>}
          </div>

          {!canCreate ? (
            <Callout tone="info">{t('offlineCapture.capture.readOnly')}</Callout>
          ) : !reference ? (
            loaded && <Callout tone="warn">{t('offlineCapture.capture.noReference')}</Callout>
          ) : kind === 'TREE_SURVEY' ? (
            <TreeSurveyForm key={kind} reference={reference} {...formProps} />
          ) : kind === 'FELLING_LOG' ? (
            <FellingLogForm key={kind} reference={reference} {...formProps} />
          ) : (
            <LogTagForm key={kind} reference={reference} {...formProps} />
          )}
        </section>

        <SavedOnDevice />
      </div>
    </>
  );
}
