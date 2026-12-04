'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { AccountMapping } from '../../types/accounting-export.types';
import { mappingStatusTone } from '../status';
import styles from '../AccountingExportPage.module.css';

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
    return [
      {
        label: t('accountingExport.mapping.editAction'),
        icon: 'edit',
        onSelect: () => onEdit(mapping),
      },
      {
        label: mapping.active
          ? t('accountingExport.mapping.deactivateAction')
          : t('accountingExport.mapping.reactivateAction'),
        icon: mapping.active ? 'blocked' : 'check',
        danger: mapping.active,
        onSelect: () => onToggleStatus(mapping),
      },
    ];
  }

  return (
    <Card
      title={t('accountingExport.mapping.title')}
      flush
      actions={
        canCreate ? (
          <Button variant="secondary" size="sm" leftIcon={<Icon name="plus" size={16} />} onClick={onAdd}>
            {t('accountingExport.mapping.add')}
          </Button>
        ) : undefined
      }
    >
      {mappings.length === 0 ? (
        <p className={styles.emptyState}>{t('accountingExport.mapping.empty')}</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{t('accountingExport.mapping.colSystemItem')}</th>
                <th>{t('accountingExport.mapping.colAccountCode')}</th>
                <th>{t('accountingExport.mapping.colAccountName')}</th>
                {hasInactive && <th>{t('accountingExport.mapping.colStatus')}</th>}
                {canEdit && (
                  <th className={styles.actionsCol}>
                    <span className="sr-only">{t('accountingExport.mapping.colActions')}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {mappings.map((mapping) => (
                <tr key={mapping.id} className={!mapping.active ? styles.inactiveRow : undefined}>
                  <td>
                    <span className={styles.clampedText} title={mapping.systemItem}>
                      {mapping.systemItem}
                    </span>
                  </td>
                  <td>
                    <span className={styles.monoCode}>{mapping.accountCode}</span>
                  </td>
                  <td>
                    <span className={styles.clampedText} title={mapping.accountName}>
                      {mapping.accountName}
                    </span>
                  </td>
                  {hasInactive && (
                    <td>
                      <Badge tone={mappingStatusTone(mapping.active)}>
                        {mapping.active ? t('accountingExport.mapping.active') : t('accountingExport.mapping.inactive')}
                      </Badge>
                    </td>
                  )}
                  {canEdit && (
                    <td className={styles.actionsCol}>
                      <RowMenu
                        label={t('accountingExport.mapping.moreActions', { item: mapping.systemItem })}
                        items={buildMenuItems(mapping)}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
