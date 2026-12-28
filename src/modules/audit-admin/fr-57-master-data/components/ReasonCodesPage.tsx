'use client';

/** S-22.6 Reason codes & lists: one tab per list. */
import { useCallback, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { Tabs } from '@/shared/components/ui/Tabs';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { listFailure, listReasonCodes, saveReasonCode } from '../api/lists.api';
import { REASON_LISTS, type ReasonCode, type ReasonList } from '../types/lists.types';

import { EntryCells } from './EntryCells';
import styles from './MasterList.module.css';
import { ReasonCodeDialog } from './ReasonCodeDialog';
import { StatusDialog } from './StatusDialog';
import { useMasterList } from './useMasterList';

type Popup = { kind: 'form'; reason?: ReasonCode } | { kind: 'status'; reason: ReasonCode };

export function ReasonCodesPage() {
  const t = useT();
  const canRead = usePermission('users-settings', 'R');
  const canCreate = usePermission('users-settings', 'C');
  const canUpdate = usePermission('users-settings', 'U');
  const load = useCallback(() => listReasonCodes(), []);
  const list = useMasterList<ReasonCode, Popup>(load, canRead);
  const [tab, setTab] = useState<ReasonList>('STOCK_ADJUSTMENT');
  const { popup } = list;
  const rows = list.rows.filter((r) => r.list === tab);

  const toggle = async (reason: ReasonCode) => {
    const active = !reason.active;
    try {
      await saveReasonCode({ ...reason, active }, reason.id);
    } catch (err) {
      list.setFailure(t(`masterData.lists.errors.${listFailure(err)}`));
      throw err;
    }
    list.setMessage(t(active ? 'masterData.lists.reactivated' : 'masterData.lists.deactivated', { name: reason.code }));
    void list.reload();
  };

  const flag = (on: boolean) =>
    on ? (
      <>
        <Icon name="check" size={15} />
        <span className="sr-only">{t('masterData.lists.yes')}</span>
      </>
    ) : (
      <>
        <span aria-hidden="true">-</span>
        <span className="sr-only">{t('masterData.lists.no')}</span>
      </>
    );

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.reasons.crumb') },
        ]}
        title={t('masterData.reasons.title')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => list.open({ kind: 'form' })}>
              {t('masterData.reasons.add')}
            </Button>
          )
        }
      />
      <div className={styles.tabs}>
        <Tabs
          label={t('masterData.reasons.title')}
          tabs={REASON_LISTS.map((id) => ({ id, label: t(`masterData.reasons.lists.${id}`) }))}
          value={tab}
          onChange={setTab}
        />
      </div>
      <div aria-live="polite" className={styles.message}>
        {list.message && <Callout tone="ok">{list.message}</Callout>}
      </div>

      {list.error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!list.error && (
        <DataTable
          caption={t(`masterData.reasons.lists.${tab}`)}
          minWidth={820}
          empty={
            <EmptyState icon="file" title={list.items === null ? t('common.loading') : t('masterData.reasons.empty')} />
          }
        >
          <thead>
            <tr>
              {(['code', 'reason', 'approval', 'photo', 'used', 'status'] as const).map((c) => (
                <th key={c} scope="col">
                  {t(`masterData.reasons.col.${c}`, { year: new Date().getFullYear() })}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={r.active ? undefined : styles.inactive}>
                <td className={tableStyles.mono}>{r.code}</td>
                <td>{r.reason}</td>
                <td>{flag(r.needsApproval)}</td>
                <td>{flag(r.needsPhoto)}</td>
                <td>{r.usedThisYear ?? '-'}</td>
                <EntryCells
                  name={r.code}
                  active={r.active}
                  canUpdate={canUpdate}
                  onEdit={() => list.open({ kind: 'form', reason: r })}
                  onStatus={() => list.open({ kind: 'status', reason: r })}
                />
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <div className={styles.note}>
        <Callout tone="info">{t('masterData.reasons.note')}</Callout>
      </div>

      {popup?.kind === 'form' && (
        <ReasonCodeDialog
          list={popup.reason?.list ?? tab}
          reason={popup.reason}
          onClose={list.close}
          onSaved={(code) => {
            list.setMessage(t('masterData.lists.saved', { name: code }));
            void list.reload();
          }}
        />
      )}
      {popup?.kind === 'status' && (
        <StatusDialog
          name={popup.reason.code}
          active={popup.reason.active}
          errorText={list.failure || undefined}
          onClose={list.close}
          onConfirm={() => toggle(popup.reason)}
        />
      )}
    </div>
  );
}
