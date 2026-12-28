'use client';

/** S-12.9 Master data – storage locations. Stock, receiving and stock takes read these (FR-30). */
import { useCallback, useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatM3 } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';
import { downloadQrTags } from '@/web-requirements/wr-07-printing';

import { listLocations, locationFailure, setLocationActive } from '../api/locations.api';
import type { StorageLocation } from '../types/locations.types';

import { LocationDialog, locationTypeLabel } from './LocationDialog';
import { MasterDataTabs } from './MasterDataTabs';
import styles from './MasterList.module.css';

type Popup = { kind: 'form'; location?: StorageLocation } | { kind: 'status'; location: StorageLocation } | null;

export function LocationsPage() {
  const t = useT();
  const locale = useLocale();
  const canRead = usePermission('users-settings', 'R');
  const canCreate = usePermission('users-settings', 'C');
  const canEdit = usePermission('users-settings', 'U');
  const [items, setItems] = useState<StorageLocation[] | null>(null);
  const [error, setError] = useState(false);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');

  const load = useCallback(
    () =>
      listLocations()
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
  const nameOf = new Map(rows.map((l) => [l.id, l.name]));
  const close = () => {
    setPopup(null);
    setFailure('');
  };

  const printLabel = (code: string, name: string, type: string) =>
    downloadQrTags(`location-${code}`, {
      title: t('masterData.locations.labelTitle'),
      tags: [{ value: code, lines: [name, locationTypeLabel(t, type)] }],
    }).catch(() => setMessage(t('masterData.locations.labelFailed')));

  function actionsFor(l: StorageLocation): RowMenuItem[] {
    const label: RowMenuItem = {
      label: t('masterData.locations.menu.label'),
      icon: 'download',
      onSelect: () => void printLabel(l.code, l.name, l.type),
    };
    if (!canEdit) return [label];
    return [
      { label: t('common.edit'), icon: 'edit', onSelect: () => setPopup({ kind: 'form', location: l }) },
      label,
      l.active
        ? {
            label: t('masterData.locations.menu.deactivate'),
            icon: 'blocked',
            danger: true,
            onSelect: () => setPopup({ kind: 'status', location: l }),
          }
        : {
            label: t('masterData.locations.menu.reactivate'),
            icon: 'refresh',
            onSelect: () => setPopup({ kind: 'status', location: l }),
          },
    ];
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.cards.locations.title') },
        ]}
        title={t('masterData.cards.locations.title')}
        actions={
          canCreate && (
            <Button
              leftIcon={<Icon name="plus" />}
              onClick={() => {
                setMessage('');
                setPopup({ kind: 'form' });
              }}
            >
              {t('masterData.locations.add')}
            </Button>
          )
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
          caption={t('masterData.cards.locations.title')}
          minWidth={820}
          empty={
            <EmptyState icon="mapPin" title={items === null ? t('common.loading') : t('masterData.locations.none')} />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t('masterData.locations.col.code')}</th>
              <th scope="col">{t('masterData.locations.col.location')}</th>
              <th scope="col">{t('masterData.locations.col.type')}</th>
              <th scope="col">{t('masterData.locations.col.parent')}</th>
              <th scope="col">{t('masterData.locations.col.capacity')}</th>
              <th scope="col">{t('masterData.locations.col.inUse')}</th>
              <th scope="col">{t('masterData.locations.col.status')}</th>
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} className={l.active ? undefined : styles.inactive}>
                <td className={tableStyles.mono}>{l.code}</td>
                <td>{l.name}</td>
                <td>{locationTypeLabel(t, l.type)}</td>
                <td>{(l.parentId !== null && nameOf.get(l.parentId)) || '-'}</td>
                <td>{l.capacityM3 === null ? '-' : formatM3(l.capacityM3, locale)}</td>
                <td>
                  {formatM3(l.inUseM3, locale)}{' '}
                  {l.capacityM3 !== null && l.inUseM3 > l.capacityM3 && (
                    <Badge tone="warn">{t('masterData.locations.overCapacity')}</Badge>
                  )}
                </td>
                <td>
                  <Badge tone={l.active ? 'ok' : 'neutral'}>
                    {t(l.active ? 'masterData.species.active' : 'masterData.species.inactive')}
                  </Badge>
                </td>
                <td className={tableStyles.actions}>
                  <RowMenu label={t('common.moreActions', { name: l.code })} items={actionsFor(l)} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <div className={styles.note}>
        <Callout tone="info">{t('masterData.locations.note')}</Callout>
      </div>

      {popup?.kind === 'form' && (
        <LocationDialog
          location={popup.location}
          all={rows}
          onClose={close}
          onSaved={(code, name, type, print) => {
            setMessage(t('masterData.locations.saved', { code }));
            void load();
            if (print) void printLabel(code, name, type);
          }}
        />
      )}
      {popup?.kind === 'status' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t(
            popup.location.active ? 'masterData.locations.deactivateTitle' : 'masterData.locations.reactivateTitle',
            { code: popup.location.code },
          )}
          description={popup.location.active ? t('masterData.locations.deactivateText') : undefined}
          confirmLabel={t(
            popup.location.active ? 'masterData.locations.menu.deactivate' : 'masterData.locations.menu.reactivate',
          )}
          tone={popup.location.active ? 'danger' : 'primary'}
          errorText={failure || undefined}
          onConfirm={async () => {
            const { location } = popup;
            try {
              await setLocationActive(location, !location.active);
            } catch (err) {
              setFailure(t(`masterData.locations.errors.${locationFailure(err)}`));
              throw err;
            }
            setMessage(t('masterData.locations.saved', { code: location.code }));
            void load();
          }}
        />
      )}
    </div>
  );
}
