'use client';

/** S-12.10 Master data – tax rates. Invoices use the approved VAT rate in force (FR-39). */
import { useCallback, useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatDate, formatPercent } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { approveTaxRate, listTaxRates, rejectTaxRate, taxFailure } from '../api/tax-rates.api';
import type { TaxRate, TaxStatus } from '../types/tax-rates.types';

import { MasterDataTabs } from './MasterDataTabs';
import styles from './MasterList.module.css';
import { TaxRateDialog } from './TaxRateDialog';

const TONE: Record<TaxStatus, BadgeTone> = {
  PENDING: 'warn',
  SCHEDULED: 'neutral',
  ACTIVE: 'ok',
  EXPIRED: 'crit',
  REJECTED: 'crit',
};

type Popup = { kind: 'add' } | { kind: 'approve' | 'reject'; rate: TaxRate } | null;

export function TaxRatesPage() {
  const t = useT();
  const locale = useLocale();
  const canRead = usePermission('users-settings', 'R');
  const canCreate = usePermission('users-settings', 'C');
  const canApprove = usePermission('users-settings', 'A');
  const [items, setItems] = useState<TaxRate[] | null>(null);
  const [error, setError] = useState(false);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');

  const load = useCallback(
    () =>
      listTaxRates()
        .then((rows) => {
          setItems(rows);
          setError(false);
        })
        .catch(() => setError(true)),
    [],
  );
  useEffect(() => {
    if (canRead) void load();
  }, [canRead, load]);

  const rows = items ?? [];
  const close = () => {
    setPopup(null);
    setFailure('');
  };
  const decide = async (action: () => Promise<void>, done: string) => {
    try {
      await action();
    } catch (err) {
      setFailure(t(`masterData.tax.errors.${taxFailure(err)}`));
      throw err;
    }
    setMessage(done);
    void load();
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.cards.tax.title') },
        ]}
        title={t('masterData.cards.tax.title')}
        actions={
          canCreate && (
            <Button
              leftIcon={<Icon name="plus" />}
              onClick={() => {
                setMessage('');
                setPopup({ kind: 'add' });
              }}
            >
              {t('masterData.tax.add')}
            </Button>
          )
        }
      />
      <div className={styles.tabs}>
        <MasterDataTabs />
      </div>
      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!error && (
        <DataTable
          caption={t('masterData.cards.tax.title')}
          minWidth={900}
          empty={<EmptyState icon="wallet" title={items === null ? t('common.loading') : t('masterData.tax.none')} />}
        >
          <thead>
            <tr>
              <th scope="col">{t('masterData.tax.col.code')}</th>
              <th scope="col">{t('masterData.tax.col.tax')}</th>
              <th scope="col">{t('masterData.tax.col.rate')}</th>
              <th scope="col">{t('masterData.tax.col.appliesTo')}</th>
              <th scope="col">{t('masterData.tax.col.from')}</th>
              <th scope="col">{t('masterData.tax.col.to')}</th>
              <th scope="col">{t('masterData.tax.col.status')}</th>
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={tableStyles.mono}>{r.code}</td>
                <td>{r.name}</td>
                <td>{formatPercent(r.ratePct, locale)}</td>
                <td>{t(`masterData.tax.applies.${r.appliesTo}`)}</td>
                <td>{formatDate(r.effectiveFrom, locale)}</td>
                <td>{r.effectiveTo ? formatDate(r.effectiveTo, locale) : '-'}</td>
                <td>
                  <Badge tone={TONE[r.status]}>{t(`masterData.tax.status.${r.status}`)}</Badge>
                </td>
                <td className={tableStyles.actions}>
                  {r.status === 'PENDING' && canApprove && (
                    <>
                      {!r.mine && (
                        <Button size="sm" onClick={() => setPopup({ kind: 'approve', rate: r })}>
                          {t('masterData.tax.approve')}
                        </Button>
                      )}{' '}
                      <Button size="sm" variant="secondary" onClick={() => setPopup({ kind: 'reject', rate: r })}>
                        {t(r.mine ? 'masterData.tax.withdraw' : 'masterData.tax.reject')}
                      </Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <div className={styles.note}>
        <Callout tone="info">{t('masterData.tax.note')}</Callout>
      </div>

      {popup?.kind === 'add' && (
        <TaxRateDialog
          onClose={close}
          onSaved={(code) => {
            setMessage(t('masterData.tax.submitted', { code }));
            void load();
          }}
        />
      )}
      {popup?.kind === 'approve' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('masterData.tax.approveTitle', { code: popup.rate.code })}
          description={t('masterData.tax.approveText', {
            rate: formatPercent(popup.rate.ratePct, locale),
            date: formatDate(popup.rate.effectiveFrom, locale),
          })}
          confirmLabel={t('masterData.tax.approve')}
          errorText={failure || undefined}
          onConfirm={() =>
            decide(() => approveTaxRate(popup.rate.id), t('masterData.tax.approved', { code: popup.rate.code }))
          }
        />
      )}
      {popup?.kind === 'reject' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('masterData.tax.rejectTitle', { code: popup.rate.code })}
          confirmLabel={t(popup.rate.mine ? 'masterData.tax.withdraw' : 'masterData.tax.reject')}
          tone="danger"
          reason={{ label: t('masterData.tax.reason'), required: true }}
          errorText={failure || undefined}
          onConfirm={(reason) =>
            decide(() => rejectTaxRate(popup.rate.id, reason), t('masterData.tax.rejected', { code: popup.rate.code }))
          }
        />
      )}
    </div>
  );
}
