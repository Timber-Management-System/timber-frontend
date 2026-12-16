'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { getCompanyName } from '@/shared/lib/system-settings';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';
import { PdfDocument } from '@/web-requirements/wr-07-printing';

import { AVAILABLE_QR_LOGS } from '../api/transport-permit.api';
import type { TransportPermit } from '../types/transport-permit.types';

import { PERMIT_STATUS_TONE } from './status';
import styles from './TransportPermitsPage.module.css';

/**
 * BR-04 delivery note. The preview is on screen; "Download PDF" builds a real A4 PDF file (WR-07),
 * so the driver gets the same document on any device instead of a browser print of the page.
 */
export function DeliveryNotePreviewDialog({ permit, onClose }: { permit: TransportPermit; onClose: () => void }) {
  const t = useT();
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const company = getCompanyName() || t('transportPermit.pdf.company');
  const logs = permit.logs ?? AVAILABLE_QR_LOGS.filter((l) => permit.selectedLogIds?.includes(l.logId));
  const scope =
    permit.scope === 'PER_CONSIGNMENT'
      ? `${t('transportPermit.scope.PER_CONSIGNMENT')} · ${t('transportPermit.tripsDone', {
          n: permit.completedTripsCount ?? 0,
          total: permit.scheduledTripsCount ?? 1,
        })}`
      : t('transportPermit.scope.PER_TRIP');

  const fields: [string, string][] = [
    [t('transportPermit.col.permit'), permit.permitId],
    [t('transportPermit.col.status'), t(`transportPermit.status.${permit.status}`)],
    [t('transportPermit.col.scope'), scope],
    [t('transportPermit.col.trip'), permit.tripOrConsignmentRef],
    [t('transportPermit.col.parent'), permit.parentFellingPermit],
    [t('transportPermit.col.vehicle'), permit.vehicleAndRoute],
    [t('transportPermit.col.driver'), permit.driverName ?? '-'],
    [
      t('transportPermit.col.volume'),
      `${permit.volumeM3.toFixed(2)} m³ · ${t('transportPermit.logsCount', { n: permit.qrLogCount })}`,
    ],
    [
      t('transportPermit.col.validity'),
      `${formatDate(permit.issuedDate, locale)} → ${formatDate(permit.expiryDate, locale)}`,
    ],
    [t('transportPermit.pdf.printed'), formatDateTime(new Date().toISOString(), locale)],
  ];

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const pdf = new PdfDocument({
        title: `${t('transportPermit.pdf.title')} ${permit.deliveryNoteRef}`,
        author: company,
        footer: `${company} · ${permit.deliveryNoteRef} · ${permit.permitId}`,
      })
        .heading(
          t('transportPermit.pdf.title'),
          permit.deliveryNoteRef,
          `${company} · ${t('transportPermit.pdf.subtitle')}`,
        )
        .fields(fields, 2)
        .section(t('transportPermit.pdf.logs'));
      if (logs.length > 0) {
        pdf.table(
          [
            { label: t('transportPermit.pdf.logId'), width: 0.22 },
            { label: t('transportPermit.pdf.species') },
            { label: t('transportPermit.pdf.length'), align: 'right', width: 0.16 },
            { label: t('transportPermit.pdf.diameter'), align: 'right', width: 0.18 },
            { label: t('transportPermit.col.volume'), align: 'right', width: 0.18 },
          ],
          logs.map((l) => [l.logId, l.species, l.lengthM.toFixed(1), String(l.diameterCm), l.volumeM3.toFixed(2)]),
          [t('transportPermit.pdf.total'), '', '', '', logs.reduce((s, l) => s + l.volumeM3, 0).toFixed(2)],
        );
      } else {
        pdf.paragraph(permit.traceableLogsSummary);
      }
      await pdf
        .paragraph(t('transportPermit.pdf.note'), 9)
        .signatures([
          t('transportPermit.pdf.signCompliance'),
          t('transportPermit.pdf.signDriver'),
          t('transportPermit.pdf.signCheckpoint'),
        ])
        .download(`delivery-note-${permit.deliveryNoteRef}`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      eyebrow={t('transportPermit.deliveryNote')}
      title={`${permit.deliveryNoteRef} · ${permit.permitId}`}
      description={t('transportPermit.pdf.subtitle')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.close')}
          </Button>
          <Button leftIcon={<Icon name="download" />} onClick={() => void download()} loading={busy}>
            {busy ? t('ui.preparingPdf') : t('ui.downloadPdf')}
          </Button>
        </>
      }
    >
      {failed && (
        <div role="alert" className={styles.viewAlerts}>
          <Callout tone="crit">{t('ui.pdfFailed')}</Callout>
        </div>
      )}
      <div className={styles.printSheet}>
        <div className={styles.printHeader}>
          <div>
            <p className={styles.printOrg}>{company}</p>
            <h3 className={styles.printDocTitle}>{t('transportPermit.pdf.title')}</h3>
          </div>
          <div className={styles.printQrBadge}>
            <span className={styles.mono}>{permit.deliveryNoteRef}</span>
            <Badge tone={PERMIT_STATUS_TONE[permit.status]}>{t(`transportPermit.status.${permit.status}`)}</Badge>
          </div>
        </div>
        <DetailList columns={2} items={fields.map(([label, value]) => ({ label, value }))} />
        <p className={styles.sub}>
          {t('transportPermit.pdf.logs')}: <span className={styles.mono}>{permit.traceableLogsSummary}</span>
        </p>
      </div>
    </Dialog>
  );
}
