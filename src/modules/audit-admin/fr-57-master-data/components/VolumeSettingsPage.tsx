'use client';

/**
 * S-12.4 Volume & calculation settings (BR-13, with BR-14 and BR-15).
 * One log volume method for the whole company. The method, bark basis and diameter unit lock once
 * the first log is recorded, so every figure stays comparable; the backend refuses a change too.
 */
import { useEffect, useMemo, useState } from 'react';

import {
  huberVolume,
  newtonVolume,
  smalianVolume,
  VOLUME_METHODS,
  type VolumeMethod,
} from '@/business-rules/br-13-volume-method';
import { BARK_BASES } from '@/business-rules/br-15-bark-basis';
import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { RadioGroup } from '@/shared/components/ui/Checkbox';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { formatDate, formatDateTime, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { getVolumeSettings, saveVolumeSettings } from '../api/volume-settings.api';
import {
  BY_PRODUCT_TREATMENTS,
  DIAMETER_UNITS,
  VOLUME_UNITS,
  type DiameterUnit,
  type VolumeSettings,
  type VolumeSettingsInput,
} from '../types/volume-settings.types';

import { MasterDataTabs } from './MasterDataTabs';
import styles from './VolumeSettingsPage.module.css';

/** Centimetres in one diameter unit: the BR-13 functions take centimetres. */
const CM_PER_UNIT: Record<DiameterUnit, number> = { CM: 1, M: 100, IN: 2.54 };
/** Sample log for the test calculation, in centimetres (the wireframe's 0.35 m and 0.45 m). */
const SAMPLE_SMALL_CM = 35;
const SAMPLE_LARGE_CM = 45;
const CUBIC_FEET_PER_M3 = 35.3147;

const toInput = (s: VolumeSettings): VolumeSettingsInput => ({
  method: s.method,
  barkBasis: s.barkBasis,
  volumeUnit: s.volumeUnit,
  diameterUnit: s.diameterUnit,
  byProductsCountAs: s.byProductsCountAs,
});

/** Shows a sample size in the chosen unit without float noise (0.35, not 0.35000000000000003). */
const inUnit = (cm: number, unit: DiameterUnit) => String(Number((cm / CM_PER_UNIT[unit]).toFixed(3)));

export function VolumeSettingsPage() {
  const t = useT();
  const locale = useLocale();
  const canEdit = usePermission('users-settings', 'U');
  const userName = useSession().user?.fullName ?? '';

  const [saved, setSaved] = useState<VolumeSettings | null>(null);
  const [form, setForm] = useState<VolumeSettingsInput | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'crit'; text: string } | null>(null);

  const [length, setLength] = useState('5.0');
  const [small, setSmall] = useState('');
  const [large, setLarge] = useState('');

  useEffect(() => {
    let active = true;
    getVolumeSettings()
      .then((s) => {
        if (!active) return;
        setSaved(s);
        setForm(toInput(s));
        setSmall(inUnit(SAMPLE_SMALL_CM, s.diameterUnit));
        setLarge(inUnit(SAMPLE_LARGE_CM, s.diameterUnit));
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const locked = Boolean(saved?.lockedSince);
  const readOnly = !canEdit;
  const dirty =
    !!saved && !!form && (Object.keys(form) as (keyof VolumeSettingsInput)[]).some((k) => form[k] !== saved[k]);

  const update = <K extends keyof VolumeSettingsInput>(key: K, value: VolumeSettingsInput[K]) => {
    setMessage(null);
    setForm((f) => (f ? { ...f, [key]: value } : f));
  };

  /** Changing the diameter unit converts the test sizes, so the sample log stays the same log. */
  const changeDiameterUnit = (unit: DiameterUnit) => {
    if (!form) return;
    const from = form.diameterUnit;
    const convert = (v: string) => {
      const n = Number(v);
      return Number.isFinite(n) && v.trim() !== '' ? inUnit(n * CM_PER_UNIT[from], unit) : v;
    };
    setSmall(convert);
    setLarge(convert);
    update('diameterUnit', unit);
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setMessage(null);
    try {
      const next = await saveVolumeSettings(form, userName);
      setSaved(next);
      setForm(toInput(next));
      setMessage({ tone: 'ok', text: t('volumeSettings.saved') });
    } catch (err) {
      const code = (err as { code?: string }).code;
      setMessage({
        tone: 'crit',
        text: code === 'VOLUME_SETTINGS_LOCKED' ? t('volumeSettings.error.locked') : t('common.loadError'),
      });
    } finally {
      setSaving(false);
    }
  };

  /** Test calculation: every method on the same log, using the BR-13 functions. */
  const test = useMemo(() => {
    if (!form) return null;
    const factor = CM_PER_UNIT[form.diameterUnit];
    const l = Number(length);
    const s = Number(small) * factor;
    const g = Number(large) * factor;
    if (![l, s, g].every((n) => Number.isFinite(n) && n > 0)) return null;
    const mid = (s + g) / 2;
    const volumes: Record<VolumeMethod, number> = {
      SMALIAN: smalianVolume(s, g, l),
      HUBER: huberVolume(mid, l),
      NEWTON: newtonVolume(s, mid, g, l),
    };
    return { volumes, mid: Number((mid / factor).toFixed(3)) };
  }, [form, length, small, large]);

  const volumeText = (m3: number) => {
    const main = `${formatNumber(m3, locale, 3)} m³`;
    return form?.volumeUnit === 'M3_CFT' ? `${main} · ${formatNumber(m3 * CUBIC_FEET_PER_M3, locale, 2)} ft³` : main;
  };

  const unitLabel = form ? t(`volumeSettings.diameterUnit.${form.diameterUnit}`) : '';
  const lockedHint = locked ? t('volumeSettings.lockedField') : undefined;

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('masterData.admin') }, { label: t('volumeSettings.title') }]}
        title={t('volumeSettings.title')}
        description={t('volumeSettings.description')}
        actions={
          canEdit && (
            <Button onClick={save} disabled={!dirty || saving}>
              {saving ? t('common.saving') : t('common.save')}
            </Button>
          )
        }
      />

      <MasterDataTabs />

      {loadError && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {saved && form && (
        <div className={styles.stack}>
          <Callout tone="warn">
            {locked
              ? t('volumeSettings.locked', { date: formatDate(saved.lockedSince, locale) })
              : t('volumeSettings.unlocked')}
          </Callout>
          {readOnly && <Callout tone="info">{t('volumeSettings.readOnly')}</Callout>}
          {message && <Callout tone={message.tone}>{message.text}</Callout>}

          <div className={styles.columns}>
            <div className={styles.column}>
              <Card title={t('volumeSettings.method.title')} icon="axe">
                <fieldset className={styles.fields} disabled={readOnly}>
                  <fieldset className={styles.fields} disabled={locked}>
                    <RadioGroup
                      legend={t('volumeSettings.method.label')}
                      name="volume-method"
                      value={form.method}
                      onChange={(v) => update('method', v as VolumeMethod)}
                      options={VOLUME_METHODS.map((m) => ({
                        value: m,
                        label: t(`volumeSettings.method.${m}`),
                      }))}
                    />
                    <RadioGroup
                      legend={t('volumeSettings.bark.label')}
                      name="bark-basis"
                      inline
                      value={form.barkBasis}
                      onChange={(v) => update('barkBasis', v as VolumeSettingsInput['barkBasis'])}
                      options={BARK_BASES.map((b) => ({ value: b, label: t(`volumeSettings.bark.${b}`) }))}
                    />
                    {locked && <p className={styles.hint}>{lockedHint}</p>}
                  </fieldset>
                  <SelectField
                    label={t('volumeSettings.volumeUnit.label')}
                    value={form.volumeUnit}
                    onChange={(e) => update('volumeUnit', e.target.value as VolumeSettingsInput['volumeUnit'])}
                    options={VOLUME_UNITS.map((u) => ({ value: u, label: t(`volumeSettings.volumeUnit.${u}`) }))}
                  />
                  <SelectField
                    label={t('volumeSettings.diameterUnit.label')}
                    value={form.diameterUnit}
                    disabled={locked}
                    hint={lockedHint}
                    onChange={(e) => changeDiameterUnit(e.target.value as DiameterUnit)}
                    options={DIAMETER_UNITS.map((u) => ({
                      value: u,
                      label: t(`volumeSettings.diameterUnit.${u}`),
                    }))}
                  />
                </fieldset>
              </Card>

              <Card title={t('volumeSettings.yield.title')} icon="chart">
                <fieldset className={styles.fields} disabled={readOnly}>
                  <RadioGroup
                    legend={t('volumeSettings.yield.label')}
                    name="by-products"
                    inline
                    value={form.byProductsCountAs}
                    onChange={(v) => update('byProductsCountAs', v as VolumeSettingsInput['byProductsCountAs'])}
                    options={BY_PRODUCT_TREATMENTS.map((b) => ({
                      value: b,
                      label: t(`volumeSettings.yield.${b}`),
                    }))}
                  />
                </fieldset>
              </Card>
            </div>

            <div className={styles.column}>
              <Card
                title={t('volumeSettings.test.title')}
                icon="clipboard"
                subtitle={t('volumeSettings.test.description')}
              >
                <div className={styles.inputs}>
                  <TextField
                    label={t('volumeSettings.test.length')}
                    inputMode="decimal"
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                  />
                  <TextField
                    label={t('volumeSettings.test.small', { unit: unitLabel })}
                    inputMode="decimal"
                    value={small}
                    onChange={(e) => setSmall(e.target.value)}
                  />
                  <TextField
                    label={t('volumeSettings.test.large', { unit: unitLabel })}
                    inputMode="decimal"
                    value={large}
                    onChange={(e) => setLarge(e.target.value)}
                  />
                </div>
                {test ? (
                  <dl className={styles.results} aria-live="polite">
                    {VOLUME_METHODS.map((m) => (
                      <div key={m} className={[styles.result, m === form.method ? styles.current : ''].join(' ')}>
                        <dt>
                          {t(`volumeSettings.test.${m}`, { mid: formatNumber(test.mid, locale, 2) })}
                          {m === form.method && <Badge tone="ok">{t('volumeSettings.test.inUse')}</Badge>}
                        </dt>
                        <dd>{volumeText(test.volumes[m])}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className={styles.hint}>{t('volumeSettings.test.invalid')}</p>
                )}
              </Card>

              <Callout tone="info">{t('volumeSettings.note')}</Callout>
              <p className={styles.meta}>
                {t('volumeSettings.lastChange', {
                  date: formatDateTime(saved.updatedAt, locale),
                  name: saved.updatedBy,
                  approver: saved.approvedBy ?? '-',
                })}
              </p>
            </div>
          </div>
        </div>
      )}
    </PageBody>
  );
}
