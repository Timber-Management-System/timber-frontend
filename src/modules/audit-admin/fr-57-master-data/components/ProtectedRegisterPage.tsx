'use client';

/**
 * S-22.3 Protected species register (FR-13, FR-57.3, BR-02). The list is FR-13's: adding and changing
 * use its dialog and permission (Trees & felling approve), so there is one legal list, not two.
 */
import { useCallback, useEffect, useState } from 'react';

import {
  getSpecies as getProtectedList,
  SpeciesFormDialog,
  type ProtectedSpecies,
} from '@/modules/site-tree/fr-13-protected-species';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { listRegister } from '../api/protected-register.api';
import type { RegisterRow } from '../types/protected-register.types';

import styles from './MasterList.module.css';

const TONE: Record<RegisterRow['status'], BadgeTone> = { PROTECTED: 'crit', RESTRICTED: 'warn', DELISTED: 'neutral' };

type Popup = { item?: ProtectedSpecies; name?: string } | null;

export function ProtectedRegisterPage() {
  const t = useT();
  const locale = useLocale();
  const canRead = usePermission('users-settings', 'R');
  const canKeep = usePermission('trees-felling', 'A');
  const [items, setItems] = useState<RegisterRow[] | null>(null);
  const [error, setError] = useState(false);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(
    () =>
      listRegister()
        .then((rows) => {
          setItems(rows);
          setError(false);
        })
        .catch(() => setError(true)),
    [],
  );
  useEffect(() => {
    if (canRead) void load();
  }, [canRead, load]);

  const rows = items ?? [];
  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };
  const change = async (entryId: number) => {
    try {
      const item = (await getProtectedList()).find((s) => s.id === entryId);
      if (item) open({ item });
      else void load();
    } catch {
      setError(true);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.register.crumb') },
        ]}
        title={t('masterData.register.title')}
        actions={
          canKeep && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => open({})}>
              {t('masterData.register.add')}
            </Button>
          )
        }
      />
      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!error && (
        <DataTable
          caption={t('masterData.register.title')}
          minWidth={900}
          empty={
            <EmptyState icon="shield" title={items === null ? t('common.loading') : t('masterData.register.empty')} />
          }
        >
          <thead>
            <tr>
              {(
                [
                  'code',
                  'name',
                  'scientific',
                  'local',
                  'reference',
                  'since',
                  'approvedBy',
                  'blocked',
                  'status',
                ] as const
              ).map((c) => (
                <th key={c} scope="col" className={c === 'blocked' ? tableStyles.num : undefined}>
                  {t(`masterData.register.col.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.code ?? r.name} className={r.status === 'DELISTED' ? styles.inactive : undefined}>
                <td className={tableStyles.mono}>{r.code ?? '-'}</td>
                <td>
                  {canKeep && r.entryId !== undefined ? (
                    <button
                      type="button"
                      className={tableStyles.link}
                      aria-label={`${t('common.edit')} ${r.name}`}
                      onClick={() => void change(r.entryId as number)}
                    >
                      {r.name}
                    </button>
                  ) : (
                    r.name
                  )}
                </td>
                <td>{r.scientificName || '-'}</td>
                <td>{r.localName || '-'}</td>
                <td>{r.legalReference || '-'}</td>
                <td>{r.since ? formatDate(r.since, locale) : '-'}</td>
                <td>{r.approvedBy || '-'}</td>
                <td className={tableStyles.num}>{r.blockedAttempts}</td>
                <td>
                  <Badge tone={TONE[r.status]}>{t(`speciesPage.status.${r.status}`)}</Badge>
                  {r.entryId === undefined && (
                    <>
                      <span className={tableStyles.sub}>{t('masterData.register.noEntry')}</span>
                      {canKeep && (
                        <Button size="sm" variant="secondary" onClick={() => open({ name: r.name })}>
                          {t('masterData.register.addEntry')}
                        </Button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <div className={styles.note}>
        <Callout tone="warn">{t('masterData.register.confirmList')}</Callout>
      </div>
      <div className={styles.note}>
        <Callout tone="info">{t('masterData.register.note')}</Callout>
      </div>

      {popup && (
        <SpeciesFormDialog
          item={popup.item}
          initialName={popup.name}
          onClose={() => setPopup(null)}
          onSaved={(saved, created) => {
            setMessage(t(created ? 'speciesPage.addedMsg' : 'speciesPage.updatedMsg', { name: saved.name }));
            void load();
          }}
        />
      )}
    </div>
  );
}
