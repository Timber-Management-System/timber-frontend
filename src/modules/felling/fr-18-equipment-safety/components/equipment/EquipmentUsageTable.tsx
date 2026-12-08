'use client';

/** Records table. On phones (≤760px) each row becomes a card with labelled fields. */
import { DataTable, tableStyles as styles } from '@/shared/components/ui/DataTable';

import { useFr18T } from '../../i18n/t';
import { canEditEquipmentUsage } from '../../permissions/fr18-permissions';
import type { EquipmentUsage } from '../../types/equipment-usage.types';
import type { Fr18Access } from '../../types/user.types';
import { formatDate, formatNumber } from '../../utils/time';

import { RecordStatusBadge } from '../common/RecordStatusBadge';
import { ReferenceCell, RowActions } from '../common/RowActions';

import { ConditionBadge } from './badges';

interface Props {
  records: EquipmentUsage[];
  access: Fr18Access;
  onView: (record: EquipmentUsage) => void;
  onEdit: (record: EquipmentUsage) => void;
}

export function EquipmentUsageTable({ records, access, onView, onEdit }: Props) {
  const t = useFr18T();
  const f = (key: string) => t(`equipment.fields.${key}`);

  return (
    <DataTable caption={t('page.tabs.equipment')} minWidth={960}>
      <thead>
        <tr>
          <th scope="col">{f('reference')}</th>
          <th scope="col">{f('usageDate')}</th>
          <th scope="col">{f('workOrderRef')}</th>
          <th scope="col">{f('equipmentType')}</th>
          <th scope="col">{f('operatorName')}</th>
          <th scope="col" className={styles.num}>
            {f('hoursUsed')}
          </th>
          <th scope="col" className={styles.num}>
            {f('fuelLitres')}
          </th>
          <th scope="col">{f('condition')}</th>
          <th scope="col">{f('status')}</th>
          <th scope="col">
            <span className="sr-only">{t('common.actions')}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {records.map((r) => (
          <tr
            key={r.id}
            className={
              r.status === 'VOID'
                ? undefined
                : r.condition === 'BREAKDOWN'
                  ? styles.rowCrit
                  : r.status === 'SUBMITTED'
                    ? styles.rowWarn
                    : undefined
            }
          >
            <ReferenceCell reference={r.reference} onView={() => onView(r)} />
            <td data-label={f('usageDate')}>{formatDate(r.usageDate)}</td>
            <td data-label={f('workOrderRef')}>
              <span>
                <span className={styles.mono}>{r.workOrderRef}</span>
                <span className={styles.sub}>{r.siteName}</span>
              </span>
            </td>
            <td data-label={f('equipmentType')}>
              <span>
                {t(`equipment.types.${r.equipmentType}`)}
                <span className={`${styles.sub} ${styles.mono}`}>{r.equipmentCode}</span>
              </span>
            </td>
            <td data-label={f('operatorName')}>{r.operatorName}</td>
            <td data-label={f('hoursUsed')} className={`${styles.num} ${styles.mono}`}>
              {formatNumber(r.hoursUsed)}
            </td>
            <td data-label={f('fuelLitres')} className={`${styles.num} ${styles.mono}`}>
              {r.fuelLitres === null ? t('common.none') : formatNumber(r.fuelLitres, 1)}
            </td>
            <td data-label={f('condition')}>
              <ConditionBadge condition={r.condition} />
            </td>
            <td data-label={f('status')}>
              <RecordStatusBadge status={r.status} />
            </td>
            <RowActions
              reference={r.reference}
              canEdit={canEditEquipmentUsage(access, r)}
              onView={() => onView(r)}
              onEdit={() => onEdit(r)}
            />
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}
