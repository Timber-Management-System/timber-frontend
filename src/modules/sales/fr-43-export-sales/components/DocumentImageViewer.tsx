'use client';

/**
 * FR-43 Export Sales - zoomable, rotatable image viewer built on next/image (`unoptimized`)
 * so dynamic session blob URLs and remote signed URLs render cleanly without ESLint disables.
 */
import Image from 'next/image';
import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './ExportSalesPage.module.css';

const MIN_ZOOM = 50;
const MAX_ZOOM = 250;
const ZOOM_STEP = 25;

export function DocumentImageViewer({ src, alt }: { src: string; alt: string }) {
  const t = useT();
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);

  if (loadFailed) {
    return <Callout tone="crit">{t('exportSales.previewImageError')}</Callout>;
  }

  return (
    <div className={styles.imageViewer}>
      <div className={styles.imageToolbar}>
        <div className={styles.imageToolbarGroup}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))}
            disabled={zoom <= MIN_ZOOM}
            aria-label={t('exportSales.zoomOut')}
          >
            −
          </Button>
          <span className={styles.zoomValue} aria-live="polite">
            {zoom}%
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))}
            disabled={zoom >= MAX_ZOOM}
            aria-label={t('exportSales.zoomIn')}
          >
            +
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setZoom(100);
              setRotation(0);
            }}
            disabled={zoom === 100 && rotation === 0}
          >
            {t('exportSales.resetView')}
          </Button>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          leftIcon={<Icon name="refresh" size={14} />}
          onClick={() => setRotation((r) => (r + 90) % 360)}
        >
          {t('exportSales.rotateImage')}
        </Button>
      </div>

      <div className={styles.imageViewport}>
        <div
          className={styles.imageCanvas}
          style={{
            width: `${zoom}%`,
            height: `${zoom}%`,
          }}
        >
          <Image
            src={src}
            alt={alt}
            fill
            unoptimized
            sizes="(max-width: 760px) 95vw, 860px"
            className={styles.previewImage}
            style={rotation ? { transform: `rotate(${rotation}deg)` } : undefined}
            onError={() => setLoadFailed(true)}
          />
        </div>
      </div>
    </div>
  );
}
