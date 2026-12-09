'use client';

/**
 * FR-17 · One log: its QR tag (what is printed), its links (tree, permit, felled record) and
 * history. "Correct size" switches the popup to a small form that needs a reason (BR-09).
 */
import { QRCodeSVG } from 'qrcode.react';
import { useState, type FormEvent } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { correctLogTag } from '../api/log-tags.api';
import { MAX_DIAMETER_CM, MAX_LOG_M, MIN_LOG_M, REASON_MIN } from '../schemas/log-tags.schema';
import type { LogTag } from '../types/log-tags.types';

import styles from './LogTags.module.css';
import { m3 } from './status';

export function LogTagDialog({
  log,
  canEdit,
  onClose,
  onPrint,
  onSaved,
}: {
  log: LogTag;
  canEdit: boolean;
  onClose: () => void;
  onPrint: () => Promise<void>;
  onSaved: (log: LogTag) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const { user } = useSession();
  const [editing, setEditing] = useState(false);
  const [length, setLength] = useState(String(log.length));
  const [diameter, setDiameter] = useState(String(log.diameter));
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ length?: string; diameter?: string; reason?: string; save?: string }>({});
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const l = Number(length);
    const d = Number(diameter);
    const found: typeof errors = {};
    if (!(l >= MIN_LOG_M) || l > MAX_LOG_M) found.length = t('logTags.error.length');
    if (!(d > 0) || d > MAX_DIAMETER_CM) found.diameter = t('logTags.error.diameter');
    if (reason.trim().length < REASON_MIN) found.reason = t('felledTrees.error.reason', { min: REASON_MIN });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      onSaved(await correctLogTag(log.id, { length: l, diameter: d }, reason, user?.fullName ?? ''));
      setEditing(false);
    } catch {
      setErrors({ save: t('common.saveError') });
    } finally {
      setBusy(false);
    }
  }

  async function print() {
    setBusy(true);
    try {
      await onPrint();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('logTags.module')}
      title={log.logId}
      description={t('logTags.view.description', { tree: log.treeId, n: log.sequence, of: log.ofLogs })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={editing ? () => setEditing(false) : onClose}>
          {editing ? t('common.cancel') : t('common.close')}
        </Button>
      }
      footer={
        editing ? (
          <Button type="submit" form="log-correct-form" disabled={busy}>
            {busy ? t('common.saving') : t('felledTrees.form.saveCorrection')}
          </Button>
        ) : (
          <>
            {canEdit && log.status === 'ACTIVE' && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                {t('logTags.correct')}
              </Button>
            )}
            {log.status === 'ACTIVE' && (
              <Button leftIcon={<Icon name="download" />} onClick={() => void print()} disabled={busy}>
                {busy ? t('ui.preparingPdf') : t('logTags.downloadTag')}
              </Button>
            )}
          </>
        )
      }
    >
      {editing ? (
        <form id="log-correct-form" className={styles.form} onSubmit={save} noValidate>
          <FormSection number="01" title={t('logTags.correctTitle')}>
            <TextField
              label={t('logTags.field.length')}
              type="number"
              inputMode="decimal"
              step={0.1}
              value={length}
              onChange={(e) => setLength(e.target.value)}
              error={errors.length}
              required
            />
            <TextField
              label={t('logTags.field.diameter')}
              type="number"
              inputMode="decimal"
              step={1}
              value={diameter}
              onChange={(e) => setDiameter(e.target.value)}
              error={errors.diameter}
              required
            />
            <FullWidth>
              <TextAreaField
                label={t('felledTrees.field.reason')}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                error={errors.reason}
                hint={t('felledTrees.form.reasonHint', { min: REASON_MIN })}
                rows={2}
                required
              />
            </FullWidth>
            {errors.save && (
              <FullWidth>
                <p className={styles.fieldError} role="alert">
                  {errors.save}
                </p>
              </FullWidth>
            )}
          </FormSection>
        </form>
      ) : (
        <>
          <FormSection number="01" title={t('logTags.section.tag')} columns={1}>
            <div className={styles.tagPreview}>
              <div className={styles.qr}>
                <QRCodeSVG value={log.logId} size={168} level="M" marginSize={2} title={log.logId} />
              </div>
              <div className={styles.tagText}>
                <span className={styles.tagCode}>{log.logId}</span>
                <span>
                  {t('logTags.tag.tree', { tree: log.treeId, species: log.species, n: log.sequence, of: log.ofLogs })}
                </span>
                <span>
                  {t('logTags.tag.size', { length: log.length, diameter: log.diameter, volume: m3(log.volumeM3) })}
                </span>
                <span>{t('logTags.tag.permit', { permit: log.permitId, record: log.felledRef })}</span>
                <span>{log.siteLot}</span>
              </div>
            </div>
          </FormSection>
          <FormSection number="02" title={t('logTags.section.details')} columns={1}>
            <DetailList
              columns={2}
              items={[
                {
                  label: t('logTags.col.status'),
                  value: (
                    <Badge tone={log.status === 'ACTIVE' ? 'ok' : 'neutral'}>{t(`logTags.status.${log.status}`)}</Badge>
                  ),
                },
                {
                  label: t('logTags.col.tag'),
                  value:
                    log.printCount > 0
                      ? t('logTags.printedTimes', {
                          count: log.printCount,
                          when: formatDateTime(log.lastPrintedAt, locale),
                        })
                      : t('logTags.notPrinted'),
                },
                {
                  label: t('logTags.col.taggedBy'),
                  value: `${log.createdBy} · ${formatDateTime(log.createdAt, locale)}`,
                },
                { label: t('logTags.field.remarks'), value: log.remarks || '—' },
              ]}
            />
          </FormSection>
          <FormSection number="03" title={t('felledTrees.section.history')} columns={1}>
            <FullWidth>
              <ol className={styles.history}>
                {[...log.history].reverse().map((event, i) => (
                  <li key={`${event.at}-${i}`}>
                    <span className={styles.historyWhat}>
                      {t(`logTags.action.${event.action}`, { name: event.by })}
                      {event.note && <span className={styles.historyNote}>{event.note}</span>}
                      {event.changes?.map((c) => (
                        <span key={c.key} className={styles.historyNote}>
                          {t(c.key)}: {c.from} → {c.to}
                        </span>
                      ))}
                    </span>
                    <time dateTime={event.at} className={styles.historyWhen}>
                      {formatDateTime(event.at, locale)}
                    </time>
                  </li>
                ))}
              </ol>
            </FullWidth>
          </FormSection>
        </>
      )}
    </Dialog>
  );
}
