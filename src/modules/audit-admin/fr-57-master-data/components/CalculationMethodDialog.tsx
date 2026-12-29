'use client';

/**
 * S-26.7 How volumes and yield are calculated: a read-only explanation of the company's method (BR-13) and bark
 * basis (BR-15), opened from report screens. Only an administrator changes them, in Volume method.
 */
import { useEffect, useState } from 'react';

import { huberVolume, newtonVolume, smalianVolume, VOLUME_METHODS } from '@/business-rules/br-13-volume-method';
import { BARK_BASES } from '@/business-rules/br-15-bark-basis';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { getVolumeSettings } from '../api/volume-settings.api';
import type { VolumeSettings } from '../types/volume-settings.types';

import styles from './CalculationMethodDialog.module.css';

/** The worked example: one log, with end and middle diameters in centimetres. */
const LOG = { lengthM: 5, end1Cm: 45, midCm: 40, end2Cm: 35 };
const EXAMPLE = {
  HUBER: huberVolume(LOG.midCm, LOG.lengthM),
  SMALIAN: smalianVolume(LOG.end1Cm, LOG.end2Cm, LOG.lengthM),
  NEWTON: newtonVolume(LOG.end1Cm, LOG.midCm, LOG.end2Cm, LOG.lengthM),
};

export function CalculationMethodDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const locale = useLocale();
  const [settings, setSettings] = useState<VolumeSettings | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getVolumeSettings()
      .then((s) => !cancelled && setSettings(s))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const metres = (cm: number) => (cm / 100).toFixed(2);

  /** Every choice is shown, with the company's one marked; nothing here can be changed. */
  const choices = <T extends string>(label: string, options: readonly T[], current: T, text: (o: T) => string) => (
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      <ul className={styles.choices} aria-label={label}>
        {options.map((o) => (
          <li key={o} className={o === current ? styles.chosen : undefined} aria-current={o === current || undefined}>
            {text(o)}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('masterData.calc.title')}
      closeLabel={t('common.close')}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!error && !settings && <p>{t('common.loading')}</p>}
      {settings && (
        <div className={styles.body}>
          {choices(t('masterData.calc.method'), VOLUME_METHODS, settings.method, (m) =>
            t(`masterData.calc.names.${m}`),
          )}
          {choices(t('volumeSettings.bark.label'), BARK_BASES, settings.barkBasis, (b) =>
            t(`volumeSettings.bark.${b}`),
          )}
          <div className={styles.row}>
            <span className={styles.label}>{t('masterData.calc.unit')}</span>
            <span>{t('masterData.calc.unitValue')}</span>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>{t('masterData.calc.byProducts')}</span>
            <span>{t(`volumeSettings.yield.${settings.byProductsCountAs}`)}</span>
          </div>
          <p className={styles.meta}>
            {t(settings.approvedBy ? 'masterData.calc.setOn' : 'masterData.calc.setOnNoApprover', {
              date: formatDate(settings.updatedAt, locale),
              name: settings.approvedBy ?? '',
            })}
          </p>

          <section className={styles.example}>
            <h3>{t('masterData.calc.example')}</h3>
            <p>
              {t('masterData.calc.exampleLog', {
                length: LOG.lengthM,
                ends: `${metres(LOG.end1Cm)}/${metres(LOG.end2Cm)}`,
                mid: metres(LOG.midCm),
              })}
            </p>
            <p>
              {(['HUBER', 'SMALIAN', 'NEWTON'] as const).map((m, i) => (
                <span key={m} className={m === settings.method ? styles.used : undefined}>
                  {i > 0 && ' · '}
                  {t(`masterData.calc.names.${m}`)} {formatNumber(EXAMPLE[m], locale, 3)} m³
                  {m === settings.method && ` (${t('masterData.calc.used')})`}
                </span>
              ))}
            </p>
          </section>

          <Callout tone="info">{t('masterData.calc.note')}</Callout>
        </div>
      )}
    </Dialog>
  );
}
