'use client';

/**
 * S-22.8 Master data changes & approvals (BR-07): tax rates and grade rules waiting for a second person, and the
 * history of every list. Old values are kept with their dates.
 */
import { useCallback, useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Tabs } from '@/shared/components/ui/Tabs';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { approveChange, listChangeHistory, listPendingChanges, rejectChange } from '../api/changes.api';
import { getVolumeSettings } from '../api/volume-settings.api';
import type { Difference, HistoryEntry, PendingChange } from '../types/changes.types';
import type { VolumeSettings } from '../types/volume-settings.types';

import styles from './MasterList.module.css';

const keyOf = (c: PendingChange) => `${c.kind}-${c.id}`;

export function ChangesPage() {
  const t = useT();
  const locale = useLocale();
  const canRead = usePermission('users-settings', 'R');
  const canApprove = usePermission('users-settings', 'A');
  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [pending, setPending] = useState<PendingChange[] | null>(null);
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [volume, setVolume] = useState<VolumeSettings | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [deciding, setDeciding] = useState<'approve' | 'reject' | null>(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [error, setError] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([listPendingChanges(), listChangeHistory()])
        .then(([waiting, past]) => {
          setPending(waiting);
          setHistory(past);
          setSelected([]);
          setError(false);
        })
        .catch(() => setError(true)),
    [],
  );
  useEffect(() => {
    if (!canRead) return;
    void load();
    getVolumeSettings()
      .then(setVolume)
      .catch(() => undefined);
  }, [canRead, load]);

  const rows = pending ?? [];
  const chosen = rows.filter((c) => selected.includes(keyOf(c)));
  const toggle = (key: string) =>
    setSelected((now) => (now.includes(key) ? now.filter((k) => k !== key) : [...now, key]));

  /** A field's label; fields without one show their own name. */
  const field = (name: string) => {
    const key = `masterData.changes.field.${name}`;
    const label = t(key);
    return label === key ? name : label;
  };
  const describe = (d: Difference) =>
    `${d.subject ? `${d.subject}: ` : ''}${field(d.field)} ${d.from ?? '-'} → ${d.to ?? '-'}`;
  const listName = (list: string) => {
    const key = `masterData.changes.list.${list.replace('.', '_')}`;
    const label = t(key);
    return label === key ? list : label;
  };
  const when = (iso?: string) => (iso ? formatDateTime(iso, locale) : '-');

  async function decide(reason: string) {
    const approve = deciding === 'approve';
    try {
      for (const change of chosen) {
        if (approve) await approveChange(change);
        else await rejectChange(change, reason);
      }
    } catch (err) {
      setFailure(t('masterData.changes.failed'));
      void load();
      throw err;
    }
    setMessage(t(approve ? 'masterData.changes.approved' : 'masterData.changes.rejected', { count: chosen.length }));
    void load();
  }
  const ask = (kind: 'approve' | 'reject') => {
    setMessage('');
    setFailure('');
    setDeciding(kind);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.history') },
        ]}
        title={t('masterData.changes.title')}
        actions={
          canApprove &&
          tab === 'pending' && (
            <>
              <Button variant="danger" disabled={chosen.length === 0} onClick={() => ask('reject')}>
                {t('common.reject')}
              </Button>
              <Button disabled={chosen.length === 0} onClick={() => ask('approve')}>
                {t('common.approve')}
              </Button>
            </>
          )
        }
      />
      <div className={styles.tabs}>
        <Tabs
          label={t('masterData.changes.title')}
          tabs={[
            { id: 'pending', label: t('masterData.changes.waiting'), count: rows.length },
            { id: 'history', label: t('masterData.changes.history') },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>
      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {!error && tab === 'pending' && (
        <DataTable
          caption={t('masterData.changes.waiting')}
          minWidth={880}
          empty={
            <EmptyState
              icon="check"
              title={pending === null ? t('common.loading') : t('masterData.changes.nothingWaiting')}
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">{t('common.select')}</span>
              </th>
              {(['list', 'record', 'change', 'from', 'by', 'impact'] as const).map((c) => (
                <th key={c} scope="col">
                  {t(`masterData.changes.col.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={keyOf(c)}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={t('masterData.changes.selectOne', { record: c.record })}
                    checked={selected.includes(keyOf(c))}
                    disabled={!canApprove || c.mine}
                    onChange={() => toggle(keyOf(c))}
                  />
                </td>
                <td>{t(`masterData.changes.kind.${c.kind}`)}</td>
                <td>{c.record}</td>
                <td>
                  {c.differences.map((d) => (
                    <div key={`${d.subject}-${d.field}`}>{describe(d)}</div>
                  ))}
                </td>
                <td>{c.effectiveFrom ? formatDate(c.effectiveFrom, locale) : t('masterData.changes.immediately')}</td>
                <td>
                  {c.requestedBy || '-'}
                  {c.mine && <span className={tableStyles.sub}>{t('masterData.changes.yours')}</span>}
                </td>
                <td>{t(`masterData.changes.impact.${c.kind}`)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {!error && tab === 'history' && (
        <DataTable
          caption={t('masterData.changes.history')}
          minWidth={880}
          empty={
            <EmptyState
              icon="file"
              title={history === null ? t('common.loading') : t('masterData.changes.noHistory')}
            />
          }
        >
          <thead>
            <tr>
              {(['when', 'by', 'list', 'record', 'action', 'change'] as const).map((c) => (
                <th key={c} scope="col">
                  {t(`masterData.changes.col.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(history ?? []).map((h) => (
              <tr key={h.id}>
                <td>{when(h.at)}</td>
                <td>{h.by || '-'}</td>
                <td>{listName(h.list)}</td>
                <td>{h.record}</td>
                <td>{field(h.action)}</td>
                <td>
                  {h.differences.length === 0 ? '-' : h.differences.map((d) => <div key={d.field}>{describe(d)}</div>)}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {volume?.lockedSince && (
        <div className={styles.note}>
          <Callout tone="crit">
            {t('masterData.changes.volumeLocked', {
              method: t(`masterData.changes.method.${volume.method}`),
              basis: t(`masterData.changes.basis.${volume.barkBasis}`),
            })}
          </Callout>
        </div>
      )}
      <div className={styles.note}>
        <Callout tone="info">{t('masterData.changes.note')}</Callout>
      </div>

      {deciding && (
        <ConfirmDialog
          open
          onClose={() => setDeciding(null)}
          title={t(`masterData.changes.${deciding}Title`, { count: chosen.length })}
          description={chosen.map((c) => c.record).join(', ')}
          confirmLabel={t(deciding === 'approve' ? 'common.approve' : 'common.reject')}
          tone={deciding === 'approve' ? 'primary' : 'danger'}
          reason={deciding === 'reject' ? { label: t('common.reason'), required: true } : undefined}
          errorText={failure || undefined}
          onConfirm={decide}
        />
      )}
    </div>
  );
}
