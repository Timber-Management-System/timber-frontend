'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { AccountMapping } from '../../types/accounting-export.types';
import { mappingStatusTone } from '../status';
import styles from '../AccountingExportPage.module.css';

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
  const [page, setPage] = useState(1);

  const hasInactive = mappings.some((m) => !m.active);
  const totalPages = Math.max(1, Math.ceil(mappings.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pageItems = mappings.slice(startIndex, startIndex + PAGE_SIZE);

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
      {pageItems.length === 0 ? (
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
              {pageItems.map((mapping) => {
                const rowClass = [!mapping.active && styles.inactiveRow, canEdit && styles.clickableRow]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <tr
                    key={mapping.id}
                    className={rowClass || undefined}
                    onClick={canEdit ? () => onEdit(mapping) : undefined}
                  >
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
                          {mapping.active
                            ? t('accountingExport.mapping.active')
                            : t('accountingExport.mapping.inactive')}
                        </Badge>
                      </td>
                    )}
                    {canEdit && (
                      <td className={styles.actionsCol} onClick={(e) => e.stopPropagation()}>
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
          </table>
        </div>
      )}

      {mappings.length > PAGE_SIZE && (
        <nav className={styles.pagination} aria-label={t('accountingExport.mapping.title')}>
          <span className={styles.paginationInfo}>
            {t('accountingExport.history.paginationShowing', {
              from: startIndex + 1,
              to: Math.min(startIndex + PAGE_SIZE, mappings.length),
              total: mappings.length,
            })}
          </span>
          <div className={styles.paginationButtons}>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              {t('accountingExport.history.paginationPrev')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              {t('accountingExport.history.paginationNext')}
            </Button>
          </div>
        </nav>
      )}
    </Card>
  );
}
