'use client';

import Link from 'next/link';

import { remainingQuota } from '@/business-rules/br-01-permit-quota';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Meter } from '@/shared/components/ui/Meter';
import { formatDate, formatM3 } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { FellingPermit } from '../types/felling-permit.types';

import styles from './FellingPermit.module.css';
import { blocksFelling, STATUS_TONE, type PermitDisplayStatus } from './status';

export function PermitDetailsDialog({
  permit,
  status,
  onClose,
  onAmend,
  editHref,
}: {
  permit: FellingPermit;
  status: PermitDisplayStatus;
  onClose: () => void;
  onAmend?: () => void;
  editHref?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const remaining = Math.max(0, remainingQuota(permit.quotaM3, permit.usedM3));

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      eyebrow={t('fellingPermit.breadcrumb')}
      title={t('fellingPermit.viewTitle', { ref: permit.permitNo })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={
        <>
          {editHref && (
            <Link href={editHref} className={buttonClassName({ variant: 'secondary' })}>
              {t('common.edit')}
            </Link>
          )}
          {onAmend && <Button onClick={onAmend}>{t('fellingPermit.amend.action')}</Button>}
        </>
      }
    >
      <div className={styles.stack}>
        <div className={styles.statusRow}>
          <Badge tone={STATUS_TONE[status]}>{t(`fellingPermit.status.${status}`)}</Badge>
          <span className={styles.muted}>{t(`fellingPermit.statusHelp.${status}`)}</span>
        </div>
        {blocksFelling(status) && <Callout tone="crit">{t('fellingPermit.blockedCallout')}</Callout>}

        <DetailList
          columns={2}
          items={[
            { label: t('fellingPermit.field.licence'), value: <span className={styles.mono}>{permit.licenceNo}</span> },
            { label: t('fellingPermit.field.issuedBy'), value: permit.issuedBy },
            { label: t('fellingPermit.field.validFrom'), value: formatDate(permit.validFrom, locale) },
            { label: t('fellingPermit.field.validUntil'), value: formatDate(permit.validUntil, locale) },
            { label: t('fellingPermit.field.site'), value: permit.site },
            { label: t('fellingPermit.field.lots'), value: permit.lots.join(', ') },
            { label: t('fellingPermit.field.species'), value: permit.species.join(', ') },
            {
              label: t('fellingPermit.field.volumeMethod'),
              value: t(`fellingPermit.volumeMethod.${permit.volumeMethod}`),
            },
          ]}
        />

        <section aria-labelledby="quota-heading">
          <h3 id="quota-heading" className={styles.h3}>
            {t('fellingPermit.section.quota')}
          </h3>
          <Meter
            value={permit.usedM3}
            max={permit.quotaM3}
            label={t('fellingPermit.usedOf', { ref: permit.permitNo })}
            valueText={t('fellingPermit.usedText', {
              used: formatM3(permit.usedM3, locale),
              quota: formatM3(permit.quotaM3, locale),
            })}
          />
          <p className={styles.muted}>{t('fellingPermit.remainingText', { remaining: formatM3(remaining, locale) })}</p>
          {permit.speciesQuotas.length > 1 && (
            <DetailList
              items={permit.speciesQuotas.map((s) => ({ label: s.species, value: formatM3(s.quotaM3, locale) }))}
            />
          )}
        </section>

        {permit.notes && <Callout tone="info">{permit.notes}</Callout>}
        {permit.decisionReason && (
          <DetailList items={[{ label: t('fellingPermit.decisionNote'), value: permit.decisionReason }]} />
        )}

        <section aria-labelledby="amend-heading">
          <h3 id="amend-heading" className={styles.h3}>
            {t('fellingPermit.section.history')}
          </h3>
          {permit.amendments.length === 0 ? (
            <p className={styles.muted}>{t('fellingPermit.noAmendments')}</p>
          ) : (
            <ol className={styles.timeline}>
              {permit.amendments.map((a) => (
                <li key={a.id}>
                  <strong>
                    {t('fellingPermit.amendLine', { from: formatM3(a.fromM3, locale), to: formatM3(a.toM3, locale) })}
                  </strong>
                  <span className={styles.muted}>
                    {formatDate(a.effectiveFrom, locale)} · {a.authorityRef} · {a.by}
                  </span>
                  <span>{a.reason}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </Dialog>
  );
}
