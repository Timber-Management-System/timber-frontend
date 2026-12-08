'use client';

/** FR-42 · S-08.15 Delivery status: every delivery note across the customer's orders. */
import Link from 'next/link';
import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { SelectField } from '@/shared/components/ui/SelectField';
import { formatDate, formatM3 } from '@/shared/lib/format';
import type { DeliveryStatus } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { deliveryRows } from '../utils/portal';

import { PortalFrame } from './PortalFrame';
import { DELIVERY_TONE, orderHref } from './status';

const STATUSES: DeliveryStatus[] = ['SCHEDULED', 'IN_TRANSIT', 'DELIVERED'];

export function PortalDeliveriesPage() {
  const t = useT();
  const locale = useLocale();
  const [status, setStatus] = useState<'' | DeliveryStatus>('');

  return (
    <PortalFrame>
      {(account) => {
        const all = deliveryRows(account);
        const rows = all.filter((d) => !status || d.status === status);
        return (
          <>
            <PageHeader title={t('portal.deliveries.title')} description={t('portal.deliveries.description')} />
            <FilterBar
              onClear={status ? () => setStatus('') : undefined}
              clearLabel={t('ui.clearFilters')}
              summary={t('ui.showing', { count: rows.length, total: all.length })}
            >
              <SelectField
                label={t('portal.field.status')}
                value={status}
                placeholder={t('common.all')}
                onChange={(e) => setStatus(e.target.value as '' | DeliveryStatus)}
                options={STATUSES.map((s) => ({ value: s, label: t(`portal.deliveryStatus.${s}`) }))}
              />
            </FilterBar>
            {rows.length === 0 ? (
              <EmptyState icon="truck" title={t('portal.deliveries.empty')} text={t('portal.deliveries.emptyHint')} />
            ) : (
              <DataTable caption={t('portal.deliveries.title')} minWidth={760}>
                <thead>
                  <tr>
                    <th scope="col">{t('portal.field.deliveryNote')}</th>
                    <th scope="col">{t('portal.field.date')}</th>
                    <th scope="col">{t('portal.field.order')}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('portal.field.quantity')}
                    </th>
                    <th scope="col">{t('portal.field.vehicle')}</th>
                    <th scope="col">{t('portal.field.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.noteNo}>
                      <td className={tableStyles.mono}>{d.noteNo}</td>
                      <td>{formatDate(d.date, locale)}</td>
                      <td>
                        <Link className={tableStyles.ref} href={orderHref(d.orderRef)}>
                          {d.orderRef}
                        </Link>
                        <span className={tableStyles.sub}>{d.summary}</span>
                      </td>
                      <td className={tableStyles.num}>{formatM3(d.quantityM3, locale)}</td>
                      <td>
                        {d.vehicle}
                        <span className={tableStyles.sub}>{d.driver}</span>
                      </td>
                      <td>
                        <Badge tone={DELIVERY_TONE[d.status]}>{t(`portal.deliveryStatus.${d.status}`)}</Badge>
                        {d.receivedBy && (
                          <span className={tableStyles.sub}>
                            {t('portal.deliveries.receivedBy', { name: d.receivedBy })}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </>
        );
      }}
    </PortalFrame>
  );
}
