'use client';

/** S-12.8 Master data – units. Yield and wastage always use m³ (BR-14); other units are for entry and display. */
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { listFailure, listUnits, saveUnit } from '../api/lists.api';
import type { Unit } from '../types/lists.types';

import { EntryCells } from './EntryCells';
import { MasterDataTabs } from './MasterDataTabs';
import styles from './MasterList.module.css';
import { StatusDialog } from './StatusDialog';
import { UnitDialog } from './UnitDialog';
import { useMasterList } from './useMasterList';

type Popup = { kind: 'form'; unit?: Unit } | { kind: 'status'; unit: Unit };

export function UnitsPage() {
  const t = useT();
  const canRead = usePermission('users-settings', 'R');
  const canCreate = usePermission('users-settings', 'C');
  const canUpdate = usePermission('users-settings', 'U');
  const list = useMasterList<Unit, Popup>(listUnits, canRead);
  const { popup } = list;

  const toggle = async (unit: Unit) => {
    const active = !unit.active;
    try {
      await saveUnit({ ...unit, active }, unit.id);
    } catch (err) {
      list.setFailure(t(`masterData.lists.errors.${listFailure(err)}`));
      throw err;
    }
    list.setMessage(t(active ? 'masterData.lists.reactivated' : 'masterData.lists.deactivated', { name: unit.name }));
    void list.reload();
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.units.title') },
        ]}
        title={t('masterData.units.title')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => list.open({ kind: 'form' })}>
              {t('masterData.units.add')}
            </Button>
          )
        }
      />
      <div className={styles.tabs}>
        <MasterDataTabs />
      </div>
      <div aria-live="polite" className={styles.message}>
        {list.message && <Callout tone="ok">{list.message}</Callout>}
      </div>

      {list.error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!list.error && (
        <DataTable
          caption={t('masterData.units.title')}
          minWidth={820}
          empty={
            <EmptyState icon="chart" title={list.items === null ? t('common.loading') : t('masterData.units.empty')} />
          }
        >
          <thead>
            <tr>
              {(['unit', 'symbol', 'type', 'base', 'conversion', 'defaultFor', 'status'] as const).map((c) => (
                <th key={c} scope="col">
                  {t(`masterData.units.col.${c}`)}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.rows.map((u) => (
              <tr key={u.id} className={u.active ? undefined : styles.inactive}>
                <td>{u.name}</td>
                <td className={tableStyles.mono}>{u.symbol}</td>
                <td>{t(`masterData.units.types.${u.unitType}`)}</td>
                <td>{u.baseSymbol ?? '-'}</td>
                <td>{u.factor ?? '-'}</td>
                <td>{u.defaultFor || '-'}</td>
                <EntryCells
                  name={u.name}
                  active={u.active}
                  canUpdate={canUpdate}
                  onEdit={() => list.open({ kind: 'form', unit: u })}
                  onStatus={u.base ? undefined : () => list.open({ kind: 'status', unit: u })}
                />
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <div className={styles.note}>
        <Callout tone="info">{t('masterData.units.note')}</Callout>
      </div>

      {popup?.kind === 'form' && (
        <UnitDialog
          unit={popup.unit}
          onClose={list.close}
          onSaved={(name) => {
            list.setMessage(t('masterData.lists.saved', { name }));
            void list.reload();
          }}
        />
      )}
      {popup?.kind === 'status' && (
        <StatusDialog
          name={popup.unit.name}
          active={popup.unit.active}
          errorText={list.failure || undefined}
          onClose={list.close}
          onConfirm={() => toggle(popup.unit)}
        />
      )}
    </div>
  );
}
