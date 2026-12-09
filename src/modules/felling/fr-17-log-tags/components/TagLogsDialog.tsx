'use client';

/**
 * FR-17 · Tag the logs of a felled tree: pick the FR-16 record, set how many logs and each log's
 * length and diameter (pre-filled by splitting the stem), save, then download the QR tags.
 */
import { useEffect, useState, type FormEvent } from 'react';

import type { FelledTree } from '@/modules/felling/fr-16-felled-trees';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { listTreesToTag, tagLogs } from '../api/log-tags.api';
import {
  hasErrors,
  logVolume,
  MAX_LOGS,
  splitStem,
  toPieces,
  validateTagLogs,
  type TagLogsErrors,
} from '../schemas/log-tags.schema';
import type { LogTag, TagLogsFormValues } from '../types/log-tags.types';

import styles from './LogTags.module.css';
import { m3 } from './status';

const FORM_ID = 'tag-logs-form';

export function TagLogsDialog({
  initialTreeId,
  onClose,
  onSaved,
}: {
  /** Pre-selects the felled tree by its tree number (opened from FR-16). */
  initialTreeId?: string;
  onClose: () => void;
  onSaved: (logs: LogTag[]) => void;
}) {
  const t = useT();
  const { user } = useSession();
  const me = user?.fullName ?? '';
  const [trees, setTrees] = useState<FelledTree[] | null>(null);
  const [values, setValues] = useState<TagLogsFormValues>({ felledRecordId: '', pieces: [], remarks: '' });
  const [errors, setErrors] = useState<TagLogsErrors>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');

  function pickTree(id: string, list: FelledTree[]) {
    const tree = list.find((r) => r.id === id);
    setValues((v) => ({
      ...v,
      felledRecordId: id,
      pieces: tree ? splitStem(tree.actualLength, tree.actualDiameter, tree.logCount) : [],
    }));
    setErrors({});
  }

  useEffect(() => {
    let cancelled = false;
    listTreesToTag()
      .then((list) => {
        if (cancelled) return;
        setTrees(list);
        const start = initialTreeId ? list.find((r) => r.treeId === initialTreeId) : undefined;
        if (start) pickTree(start.id, list);
      })
      .catch(() => {
        if (!cancelled) setTrees([]);
      });
    return () => {
      cancelled = true;
    };
    // Runs once when the popup opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tree = trees?.find((r) => r.id === values.felledRecordId);
  const total = values.pieces.reduce((sum, p) => sum + (Number(p.length) || 0), 0);
  const volume = values.pieces.reduce((sum, p) => sum + logVolume(Number(p.length), Number(p.diameter)), 0);

  function setCount(count: number) {
    if (!tree) return;
    setValues((v) => ({ ...v, pieces: splitStem(tree.actualLength, tree.actualDiameter, count) }));
    setErrors({});
  }

  function setPiece(i: number, key: 'length' | 'diameter', value: string) {
    setValues((v) => ({ ...v, pieces: v.pieces.map((p, j) => (j === i ? { ...p, [key]: value } : p)) }));
    if (errors.piece?.[i]) setErrors((e) => ({ ...e, piece: { ...e.piece, [i]: {} } }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateTagLogs(values, tree?.actualLength ?? null);
    setErrors(found);
    if (hasErrors(found)) return;
    setSaving(true);
    setFailure('');
    try {
      const logs = await tagLogs(values.felledRecordId, toPieces(values.pieces), values.remarks, me);
      onSaved(logs);
      onClose();
    } catch (error) {
      const code = (error as { code?: string })?.code;
      setFailure(code ? t(`logTags.failure.${code}`) : t('common.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('logTags.module')}
      title={t('logTags.form.title')}
      description={t('logTags.form.description')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} disabled={saving || !tree}>
          {saving ? t('common.saving') : t('logTags.form.save', { count: values.pieces.length })}
        </Button>
      }
    >
      <form id={FORM_ID} className={styles.form} onSubmit={onSubmit} noValidate>
        <div className={styles.alert}>{failure && <Callout tone="crit">{failure}</Callout>}</div>
        <FormSection number="01" title={t('logTags.section.tree')}>
          <FullWidth>
            <SelectField
              label={t('logTags.field.felledTree')}
              value={values.felledRecordId}
              onChange={(e) => trees && pickTree(e.target.value, trees)}
              placeholder={
                trees === null
                  ? t('common.loading')
                  : trees.length === 0
                    ? t('logTags.form.noTrees')
                    : t('common.select')
              }
              options={(trees ?? []).map((r) => ({
                value: r.id,
                label: t('logTags.form.treeOption', {
                  record: r.recordId,
                  tree: r.treeId,
                  species: r.species,
                  length: r.actualLength,
                  diameter: r.actualDiameter,
                }),
              }))}
              error={errors.felledRecordId ? t(errors.felledRecordId) : undefined}
              hint={t('logTags.form.treeHint')}
              required
            />
          </FullWidth>
          {tree && (
            <FullWidth>
              <p className={styles.facts}>
                {t('logTags.form.treeFacts', { site: tree.siteLot, permit: tree.permitId, team: tree.fellingTeam })}
              </p>
            </FullWidth>
          )}
        </FormSection>

        {tree && (
          <FormSection number="02" title={t('logTags.section.logs')}>
            <TextField
              label={t('logTags.field.count')}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_LOGS}
              step={1}
              value={String(values.pieces.length)}
              onChange={(e) => setCount(Number(e.target.value))}
              hint={t('logTags.form.countHint')}
            />
            <FullWidth>
              <ol className={styles.pieces} aria-label={t('logTags.section.logs')}>
                {values.pieces.map((p, i) => (
                  <li key={i} className={styles.piece}>
                    <span className={styles.pieceNo} aria-hidden="true">
                      {i + 1}
                    </span>
                    <TextField
                      label={t('logTags.form.pieceLength', { n: i + 1 })}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={0.1}
                      value={p.length}
                      onChange={(e) => setPiece(i, 'length', e.target.value)}
                      error={errors.piece?.[i]?.length ? t(errors.piece[i].length!) : undefined}
                    />
                    <TextField
                      label={t('logTags.form.pieceDiameter', { n: i + 1 })}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={1}
                      value={p.diameter}
                      onChange={(e) => setPiece(i, 'diameter', e.target.value)}
                      error={errors.piece?.[i]?.diameter ? t(errors.piece[i].diameter!) : undefined}
                    />
                    <span className={styles.pieceVolume}>{m3(logVolume(Number(p.length), Number(p.diameter)))} m³</span>
                  </li>
                ))}
              </ol>
              <p
                className={[styles.total, errors.pieces ? styles.totalCrit : ''].join(' ')}
                role="status"
                aria-live="polite"
              >
                {errors.pieces
                  ? t(errors.pieces, errors.values)
                  : t('logTags.form.total', {
                      length: Math.round(total * 10) / 10,
                      stem: tree.actualLength,
                      volume: m3(volume),
                    })}
              </p>
            </FullWidth>
            <FullWidth>
              <TextAreaField
                label={t('logTags.field.remarks')}
                value={values.remarks}
                onChange={(e) => setValues((v) => ({ ...v, remarks: e.target.value }))}
                rows={2}
              />
            </FullWidth>
          </FormSection>
        )}
        <p className={styles.addedBy}>{t('logTags.form.taggedBy', { name: me })}</p>
      </form>
    </Dialog>
  );
}
