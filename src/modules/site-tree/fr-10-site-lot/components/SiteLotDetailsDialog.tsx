'use client';

/**
 * FR-10 · S-03.8 Site / lot detail – view popup. Read-only, with "Edit site" when the role may edit.
 * Felled, permit quota and saplings figures come from other modules (FR-05/06, FR-15, FR-14);
 * the trees list comes from FR-11 Tree survey. They are added when those modules are ready.
 */
import type { ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { DirectionsLink, OsmMap } from '@/web-requirements/wr-06-map-view';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { SiteLot } from '../types/site-lot.types';

import styles from './SiteLot.module.css';
import { STATUS_TONE, siteLotName, statusKey } from './status';

export function SiteLotDetailsDialog({
  site,
  onClose,
  onEdit,
}: {
  site: SiteLot;
  onClose: () => void;
  /** Leave out to hide "Edit site" (role without permission). */
  onEdit?: () => void;
}) {
  const t = useT();

  const details: [string, ReactNode][] = [
    [t('siteLot.field.district'), site.district],
    [t('siteLot.field.gnDivision'), site.gnDivision || '—'],
    [t('siteLot.field.owner'), site.owner],
    [t('siteLot.field.ownershipType'), t(`siteLot.ownership.${site.ownershipType}`)],
    [t('siteLot.field.area'), site.area],
    [t('siteLot.col.permits'), site.permit || '—'],
    [t('siteLot.field.accessNotes'), site.accessNotes || '—'],
    [
      t('siteLot.col.status'),
      <Badge key="status" tone={STATUS_TONE[site.status]}>
        {t(statusKey(site.status))}
      </Badge>,
    ],
    [t('siteLot.view.treesSurveyed'), site.treeCount],
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('siteLot.module')}
      title={siteLotName(site)}
      description={t('siteLot.view.description')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={
        <>
          <DirectionsLink latitude={site.latitude} longitude={site.longitude} name={siteLotName(site)} />
          {onEdit && <Button onClick={onEdit}>{t('siteLot.view.edit')}</Button>}
        </>
      }
    >
      <FormSection number="01" title={t('siteLot.section.details')} columns={1}>
        <dl className={styles.details}>
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </FormSection>
      <FormSection number="02" title={t('siteLot.section.location')} columns={1}>
        <dl className={styles.details}>
          <div>
            <dt>{t('siteLot.col.gps')}</dt>
            <dd className={styles.mono}>
              {site.latitude}, {site.longitude}
            </dd>
          </div>
        </dl>
        <FullWidth>
          <OsmMap
            markers={[
              {
                id: site.id,
                latitude: site.latitude,
                longitude: site.longitude,
                label: siteLotName(site),
                tone: 'brand',
              },
            ]}
            selectedId={site.id}
            ariaLabel={t('siteLot.map.detail')}
            height={240}
          />
        </FullWidth>
      </FormSection>
    </Dialog>
  );
}
