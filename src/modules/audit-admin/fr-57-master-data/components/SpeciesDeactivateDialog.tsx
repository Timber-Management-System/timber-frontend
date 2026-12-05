'use client';

/**
 * Deactivate species in use (S-22.9) and the matching reactivate confirmation.
 * Species are never deleted (BR-09): deactivating needs a reason, shows where the species is used,
 * and deactivated species stay in reports. The reason goes to the audit log (FR-03).
 * Render it only while open.
 */
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { setSpeciesActive } from '../api/species.api';
import type { Species, SpeciesUsage } from '../types/species.types';

import styles from './SpeciesDetailPage.module.css';

const USAGE_KEYS: Array<keyof SpeciesUsage> = [
  'fellingPermits',
  'surveyedTrees',
  'logsInYard',
  'stockItems',
  'priceListLines',
];

export function SpeciesDeactivateDialog({
  species,
  onClose,
  onDone,
}: {
  species: Species;
  onClose: () => void;
  onDone: (species: Species) => void;
}) {
  const t = useT();
  const deactivating = species.active;
  const used = USAGE_KEYS.filter((k) => species.usage[k] > 0);
  const name = `${species.code} · ${species.nameEn}`;

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={t(deactivating ? 'masterData.species.deactivate.title' : 'masterData.species.reactivate.title', { name })}
      description={t(deactivating ? 'masterData.species.deactivate.text' : 'masterData.species.reactivate.text')}
      confirmLabel={t(deactivating ? 'masterData.species.deactivate.confirm' : 'masterData.species.reactivate.confirm')}
      tone={deactivating ? 'danger' : 'primary'}
      reason={deactivating ? { label: t('masterData.species.deactivate.reason'), required: true } : undefined}
      onConfirm={async (reason) => {
        onDone(await setSpeciesActive(species.code, !deactivating, reason));
      }}
    >
      {deactivating && (
        <div>
          <p className={styles.usageHeading}>{t('masterData.species.deactivate.usage')}</p>
          {used.length === 0 ? (
            <p className={styles.usageNone}>{t('masterData.species.deactivate.unused')}</p>
          ) : (
            <dl className={styles.usage}>
              {used.map((k) => (
                <div key={k}>
                  <dt>{t(`masterData.species.usage.${k}`)}</dt>
                  <dd>{species.usage[k]}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </ConfirmDialog>
  );
}
