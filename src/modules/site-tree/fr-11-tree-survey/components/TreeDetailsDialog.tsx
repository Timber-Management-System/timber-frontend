'use client';

/** FR-11 · view one surveyed tree (read-only), with "Edit tree" while it can still be corrected. */
import { useState, type ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { DirectionsLink, OsmMap } from '@/web-requirements/wr-06-map-view';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { SurveyTree } from '../types/tree-survey.types';

import { MAP_TONE, STATUS_TONE, statusKey } from './status';
import { treePhotoSrc } from '../api/tree-survey.api';
import styles from './TreeSurvey.module.css';

export function TreeDetailsDialog({
  tree,
  onClose,
  onEdit,
  onPrintTag,
}: {
  tree: SurveyTree;
  onClose: () => void;
  /** Leave out to hide "Edit tree" (no permission, or the tree is locked). */
  onEdit?: () => void;
  /** Downloads the tree tag PDF; leave out for felled trees. */
  onPrintTag?: () => Promise<void>;
}) {
  const t = useT();
  const [printing, setPrinting] = useState(false);

  const rows = (list: [string, ReactNode][]) => (
    <dl className={styles.details}>
      {list.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );

  const photo = treePhotoSrc(tree);
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('treeSurvey.module')}
      title={tree.treeId}
      description={tree.siteLot}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={
        <>
          <DirectionsLink latitude={tree.latitude} longitude={tree.longitude} name={tree.treeId} />
          {onPrintTag && (
            <Button
              variant="secondary"
              leftIcon={<Icon name="download" />}
              disabled={printing}
              onClick={() => {
                setPrinting(true);
                void onPrintTag().finally(() => setPrinting(false));
              }}
            >
              {printing ? t('ui.preparingPdf') : t('treeSurvey.printTag')}
            </Button>
          )}
          {onEdit && <Button onClick={onEdit}>{t('treeSurvey.view.edit')}</Button>}
        </>
      }
    >
      <FormSection number="01" title={t('treeSurvey.section.tree')} columns={1}>
        {rows([
          [t('treeSurvey.field.siteLot'), tree.siteLot],
          [t('treeSurvey.field.species'), tree.species],
          [t('treeSurvey.field.girth'), tree.girth],
          [t('treeSurvey.field.height'), tree.height],
          [t('treeSurvey.field.volume'), `${tree.volume} m³`],
          [
            t('treeSurvey.col.status'),
            <Badge key="status" tone={STATUS_TONE[tree.status]}>
              {t(statusKey(tree.status))}
            </Badge>,
          ],
        ])}
      </FormSection>
      <FormSection number="02" title={t('treeSurvey.section.location')} columns={1}>
        {rows([
          [
            t('treeSurvey.col.gps'),
            <span key="gps" className={styles.mono}>
              {tree.latitude}, {tree.longitude}
            </span>,
          ],
          [t('treeSurvey.field.photo'), tree.photo || '-'],
          [t('treeSurvey.field.notes'), tree.notes || '-'],
          [t('treeSurvey.col.surveyedBy'), tree.surveyedBy || '-'],
          [t('treeSurvey.view.surveyedAt'), new Date(tree.surveyedAt).toLocaleString()],
        ])}
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- served by the API with the session cookie
          <img src={photo} alt={tree.photo} className={styles.detailPhoto} />
        )}
        <div className={styles.detailMap}>
          <OsmMap
            markers={[
              {
                id: tree.id,
                latitude: tree.latitude,
                longitude: tree.longitude,
                label: `${tree.treeId} · ${tree.species}`,
                tone: MAP_TONE[tree.status],
              },
            ]}
            selectedId={tree.id}
            ariaLabel={t('treeSurvey.map.detail')}
            height={220}
            singleZoom={16}
          />
        </div>
      </FormSection>
    </Dialog>
  );
}
