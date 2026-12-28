'use client';

/** S-12.7 Master data – grades. Used by quality inspection (FR-28), stock (FR-30) and pricing (FR-37). */
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu } from '@/shared/components/ui/RowMenu';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { gradeFailure, listGrades, saveGrade } from '../api/grades.api';
import type { Grade } from '../types/grades.types';

import { GradeDialog } from './GradeDialog';
import { MasterDataTabs } from './MasterDataTabs';
import styles from './MasterList.module.css';

type Popup = { kind: 'form'; grade?: Grade } | { kind: 'status'; grade: Grade } | null;

export function GradesPage() {
  const t = useT();
  const canRead = usePermission('users-settings', 'R');
  const canCreate = usePermission('users-settings', 'C');
  const canUpdate = usePermission('users-settings', 'U');
  const [items, setItems] = useState<Grade[] | null>(null);
  const [error, setError] = useState(false);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');

  const load = useCallback(
    () =>
      listGrades()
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
    setFailure('');
    setPopup(next);
  };
  const toggle = async (grade: Grade) => {
    const active = !grade.active;
    try {
      await saveGrade({ ...grade, active }, grade.id);
    } catch (err) {
      setFailure(t(`masterData.grades.errors.${gradeFailure(err)}`));
      throw err;
    }
    setMessage(t(active ? 'masterData.grades.reactivated' : 'masterData.grades.deactivated', { code: grade.code }));
    void load();
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.grades.title') },
        ]}
        title={t('masterData.grades.title')}
        actions={
          <>
            <Link href="/audit-admin/master-data/grade-rules" className={buttonClassName({ variant: 'secondary' })}>
              {t('masterData.grades.rulesLink')}
            </Link>
            {canCreate && (
              <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'form' })}>
                {t('masterData.grades.add')}
              </Button>
            )}
          </>
        }
      />
      <div className={styles.tabs}>
        <MasterDataTabs />
      </div>
      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!error && (
        <DataTable
          caption={t('masterData.grades.title')}
          minWidth={860}
          empty={
            <EmptyState icon="clipboard" title={items === null ? t('common.loading') : t('masterData.grades.empty')} />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t('masterData.grades.col.code')}</th>
              <th scope="col">{t('masterData.grades.col.grade')}</th>
              <th scope="col">{t('masterData.grades.col.appliesTo')}</th>
              <th scope="col">{t('masterData.grades.col.description')}</th>
              <th scope="col">{t('masterData.grades.col.priceFactor')}</th>
              <th scope="col">{t('masterData.grades.col.status')}</th>
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id} className={g.active ? undefined : styles.inactive}>
                <td className={tableStyles.mono}>{g.code}</td>
                <td>{g.name}</td>
                <td>{t(`masterData.grades.applies.${g.appliesTo}`)}</td>
                <td>{g.description || '-'}</td>
                <td>{g.priceFactor === undefined ? '-' : g.priceFactor.toFixed(2)}</td>
                <td>
                  <Badge tone={g.active ? 'ok' : 'neutral'}>
                    {t(g.active ? 'masterData.species.active' : 'masterData.species.inactive')}
                  </Badge>
                </td>
                <td className={tableStyles.actions}>
                  {canUpdate && (
                    <RowMenu
                      label={t('common.moreActions', { name: g.name })}
                      items={[
                        { label: t('common.edit'), icon: 'edit', onSelect: () => open({ kind: 'form', grade: g }) },
                        {
                          label: t(g.active ? 'masterData.grades.deactivate' : 'masterData.grades.reactivate'),
                          icon: g.active ? 'close' : 'check',
                          onSelect: () => open({ kind: 'status', grade: g }),
                        },
                      ]}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <div className={styles.note}>
        <Callout tone="info">{t('masterData.grades.note')}</Callout>
      </div>

      {popup?.kind === 'form' && (
        <GradeDialog
          grade={popup.grade}
          onClose={() => setPopup(null)}
          onSaved={(code) => {
            setMessage(t('masterData.grades.saved', { code }));
            void load();
          }}
        />
      )}
      {popup?.kind === 'status' && (
        <ConfirmDialog
          open
          onClose={() => setPopup(null)}
          title={t(popup.grade.active ? 'masterData.grades.deactivateTitle' : 'masterData.grades.reactivateTitle', {
            code: popup.grade.code,
          })}
          description={t(popup.grade.active ? 'masterData.grades.deactivateText' : 'masterData.grades.reactivateText')}
          confirmLabel={t(popup.grade.active ? 'masterData.grades.deactivate' : 'masterData.grades.reactivate')}
          errorText={failure || undefined}
          onConfirm={() => toggle(popup.grade)}
        />
      )}
    </div>
  );
}
