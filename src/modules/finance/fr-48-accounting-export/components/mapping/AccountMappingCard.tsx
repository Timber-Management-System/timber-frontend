'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { AccountMapping } from '../../types/accounting-export.types';
import mobileStyles from '../AccountingExportMobile.module.css';
import styles from '../AccountingExportPage.module.css';
import { mappingStatusTone } from '../status';
import { TablePagination } from '../TablePagination';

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
      flush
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

      {pageItems.length === 0 ? (
        <p className={styles.emptyState}>{t('accountingExport.mapping.empty')}</p>
      ) : (
        <>
          <div className={`${styles.tableWrap} ${mobileStyles.desktopTableWrap}`}>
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
                  const canEditRow = canEdit && mapping.active;
                  const rowClass = [!mapping.active && styles.inactiveRow, canEditRow && styles.clickableRow]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <tr
                      key={mapping.id}
                      className={rowClass || undefined}
                      onClick={canEditRow ? () => onEdit(mapping) : undefined}
                    >
                      <td>
                        {canEditRow ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className={styles.mappingTrigger}
                            aria-label={t('accountingExport.mapping.editAria', { item: mapping.systemItem })}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEdit(mapping);
                            }}
                          >
                            <span className={styles.clampedText} title={mapping.systemItem}>
                              {mapping.systemItem}
                            </span>
                          </Button>
                        ) : (
                          <span className={styles.clampedText} title={mapping.systemItem}>
                            {mapping.systemItem}
                          </span>
                        )}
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

          <ul className={mobileStyles.mobileList}>
            {pageItems.map((mapping) => {
              const canEditRow = canEdit && mapping.active;
              const itemClass = [
                mobileStyles.mobileItem,
                !mapping.active && mobileStyles.mobileInactive,
                canEditRow && mobileStyles.mobileClickable,
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <li key={mapping.id} className={itemClass} onClick={canEditRow ? () => onEdit(mapping) : undefined}>
                  <div className={mobileStyles.mobileTopRow}>
                    {canEditRow ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className={mobileStyles.mobileTitleBtn}
                        aria-label={t('accountingExport.mapping.editAria', { item: mapping.systemItem })}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(mapping);
                        }}
                      >
                        {mapping.systemItem}
                      </Button>
                    ) : (
                      <span className={mobileStyles.mobileTitle}>{mapping.systemItem}</span>
                    )}
                    {canEdit && (
                      <div onClick={(e) => e.stopPropagation()}>
                        <RowMenu
                          label={t('accountingExport.mapping.moreActions', { item: mapping.systemItem })}
                          items={buildMenuItems(mapping)}
                        />
                      </div>
                    )}
                  </div>
                  <div className={mobileStyles.mobileMetaRow}>
                    <span className={mobileStyles.mobileCodePill}>{mapping.accountCode}</span>
                    <span className={mobileStyles.mobileSubtext}>{mapping.accountName}</span>
                    {hasInactive && (
                      <Badge tone={mappingStatusTone(mapping.active)}>
                        {mapping.active
                          ? t('accountingExport.mapping.active')
                          : t('accountingExport.mapping.inactive')}
                      </Badge>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <TablePagination
        ariaLabel={t('accountingExport.mapping.paginationAria')}
        page={currentPage}
        pageSize={PAGE_SIZE}
        totalItems={mappings.length}
        onPageChange={setPage}
      />
    </Card>
  );
}