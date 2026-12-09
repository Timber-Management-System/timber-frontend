'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { AccountMapping } from '../../types/accounting-export.types';
import styles from '../AccountingExportPage.module.css';
import { mappingStatusTone } from '../status';

const PAGE_SIZE = 10;

export interface AccountMappingCardProps {
  mappings: AccountMapping[];
  canCreate: boolean;
  canEdit: boolean;
  onAdd: () => void;
  onEdit: (mapping: AccountMapping) => void;
  onToggleStatus: (mapping: AccountMapping) => void;
}

export function AccountMappingCard({
  mappings,
  canCreate,
  canEdit,
  onAdd,
  onEdit,
  onToggleStatus,
}: AccountMappingCardProps) {
  const t = useT();

  const hasInactive = mappings.some((m) => !m.active);

  function buildMenuItems(mapping: AccountMapping): RowMenuItem[] {
    if (!canEdit) return [];
    const items: RowMenuItem[] = [];
    if (mapping.active) {
      items.push({
        label: t('accountingExport.mapping.editAction'),
        icon: 'edit',
        onSelect: () => onEdit(mapping),
      });
    }
    items.push({
      label: mapping.active
        ? t('accountingExport.mapping.deactivateAction')
        : t('accountingExport.mapping.reactivateAction'),
      icon: mapping.active ? 'blocked' : 'check',
      danger: mapping.active,
      onSelect: () => onToggleStatus(mapping),
    });
    return items;
  }

  return (
    <Card
      title={t('accountingExport.mapping.title')}
      className={styles.mappingCard}
      actions={
        canCreate ? (
          <Button variant="secondary" size="sm" leftIcon={<Icon name="plus" size={16} />} onClick={onAdd}>
            {t('accountingExport.mapping.add')}
          </Button>
        ) : undefined
      }
    >
      {canEdit && hasInactive && (
        <div className={styles.historyToolbar}>
          <Callout tone="info">{t('accountingExport.mapping.inactiveLockedNotice')}</Callout>
        </div>
      )}

      <DataTable
        caption={t('accountingExport.mapping.title')}
        minWidth={620}
        pageSize={PAGE_SIZE}
        empty={<EmptyState icon="sliders" title={t('accountingExport.mapping.empty')} />}
      >
        <thead>
          <tr>
            <th scope="col">{t('accountingExport.mapping.colSystemItem')}</th>
            <th scope="col">{t('accountingExport.mapping.colAccountCode')}</th>
            <th scope="col">{t('accountingExport.mapping.colAccountName')}</th>
            {hasInactive && <th scope="col">{t('accountingExport.mapping.colStatus')}</th>}
            {canEdit && (
              <th scope="col" className={tableStyles.actions}>
                {t('accountingExport.mapping.colActions')}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {mappings.map((mapping) => {
            const canEditRow = canEdit && mapping.active;
            return (
              <tr key={mapping.id} className={mapping.active ? undefined : styles.inactiveRow}>
                <td className={tableStyles.strong}>
                  {canEditRow ? (
                    <button
                      type="button"
                      className={tableStyles.link}
                      aria-label={t('accountingExport.mapping.editAria', { item: mapping.systemItem })}
                      onClick={() => onEdit(mapping)}
                    >
                      {mapping.systemItem}
                    </button>
                  ) : (
                    mapping.systemItem
                  )}
                </td>
                <td className={tableStyles.mono}>{mapping.accountCode}</td>
                <td>{mapping.accountName}</td>
                {hasInactive && (
                  <td>
                    <Badge tone={mappingStatusTone(mapping.active)}>
                      {mapping.active ? t('accountingExport.mapping.active') : t('accountingExport.mapping.inactive')}
                    </Badge>
                  </td>
                )}
                {canEdit && (
                  <td className={tableStyles.actions}>
                    <RowMenu
                      label={t('accountingExport.mapping.moreActions', { item: mapping.systemItem })}
                      items={buildMenuItems(mapping)}
                    />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </DataTable>
    </Card>
  );
}
