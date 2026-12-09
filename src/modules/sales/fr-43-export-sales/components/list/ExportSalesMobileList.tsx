'use client';

/** FR-43 Export Sales - stacked 3-row mobile card list (<= 640px) with full RBAC parity. */
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportSaleItem } from '../../types/export-sales.types';
import { DOC_STATUS_TONE, ORDER_STATUS_TONE, docStatusKey, formatMoney, orderStatusKey } from '../status';
import mobileStyles from './ExportSalesMobileList.module.css';

export function ExportSalesMobileList({
  items,
  onView,
  actionsFor,
}: {
  items: ExportSaleItem[];
  onView: (itemId: string) => void;
  actionsFor: (item: ExportSaleItem) => RowMenuItem[];
}) {
  const t = useT();
  const locale = useLocale();

  return (
    <ul className={mobileStyles.mobileList} aria-label={t('exportSales.title')}>
      {items.map((item) => {
        const timberMeta = [item.speciesGrade, item.container].filter(Boolean).join(' · ');

        return (
          <li key={item.id} className={mobileStyles.mobileItem}>
            {/* Row 1: Reference trigger + Order status badge + RowMenu */}
            <div className={mobileStyles.rowTop}>
              <div className={mobileStyles.rowTopLeft}>
                <Button variant="ghost" size="sm" className={mobileStyles.refButton} onClick={() => onView(item.id)}>
                  {item.reference}
                </Button>
                <Badge tone={ORDER_STATUS_TONE[item.orderStatus]}>{t(orderStatusKey(item.orderStatus))}</Badge>
              </div>

              <div className={mobileStyles.menuWrap} onClick={(e) => e.stopPropagation()}>
                <RowMenu label={t('common.moreActions', { name: item.reference })} items={actionsFor(item)} />
              </div>
            </div>

            {/* Row 2: Customer name + Sales order / destination / incoterm / species context */}
            <div className={mobileStyles.rowMiddle}>
              <span className={mobileStyles.customerName} title={item.customerName}>
                {item.customerName}
              </span>

              <div className={mobileStyles.contextLine}>
                <span className={mobileStyles.monoInline}>{item.salesOrderRef}</span>
                {item.destinationCountry && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={mobileStyles.countryInline}>
                      <Icon name="arrowUpRight" size={12} />
                      {item.destinationCountry}
                    </span>
                  </>
                )}
                {item.incoterm && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={mobileStyles.monoInline}>{item.incoterm}</span>
                  </>
                )}
              </div>

              {timberMeta && <div className={mobileStyles.contextLine}>{timberMeta}</div>}
            </div>

            {/* Row 3: Volume, Contract value, ETD + Document status badge */}
            <div className={mobileStyles.rowBottom}>
              <div className={mobileStyles.metricsGroup}>
                {item.volumeM3 !== undefined && (
                  <span className={mobileStyles.metricMuted}>{item.volumeM3.toFixed(2)} m³</span>
                )}
                {item.totalValue !== undefined && (
                  <span className={mobileStyles.metricValue}>{formatMoney(item.totalValue, item.currency)}</span>
                )}
                {item.etd && (
                  <span className={mobileStyles.metricMuted}>
                    {t('exportSales.field.etd')}: {formatDate(item.etd, locale)}
                  </span>
                )}
              </div>

              <Badge tone={DOC_STATUS_TONE[item.documentStatus]}>{t(docStatusKey(item.documentStatus))}</Badge>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
