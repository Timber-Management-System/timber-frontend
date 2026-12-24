'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { formatDate } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { downloadDeliveryNotePdf } from '../api/delivery-notes.api';
import { useDeliveryNote } from '../hooks/useDeliveryNotes';
import { useFr21T } from '../i18n/messages';
import { DEFAULT_ISSUER, verificationCode } from '../schemas/delivery-note.schema';

import styles from './DeliveryNotePage.module.css';

/** Printable delivery note (screen S-05.3). Opened from the Trips list or the Delivery notes list. */
export function DeliveryNotePage() {
  const t = useFr21T();
  const locale = useLocale();
  const params = useParams<{ noteNo: string }>();
  const noteNo = decodeURIComponent(params.noteNo ?? '');
  const { note, loading, error } = useDeliveryNote(noteNo);
  const issuer = DEFAULT_ISSUER;

  const [downloadError, setDownloadError] = useState('');
  // In mock mode there is no server PDF, so Download also opens the print dialog ("Save as PDF").
  const print = () => window.print();
  const download = async () => {
    if (USE_MOCK_API) return print();
    setDownloadError('');
    try {
      await downloadDeliveryNotePdf(noteNo);
    } catch (e) {
      setDownloadError((e instanceof ApiError && e.serverMessage) || t('fr21.preview.downloadFailed'));
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.noPrint}>
        <PageHeader
          breadcrumb={[
            { label: t('dashboard.home'), href: '/dashboard' },
            { label: t('fr21.breadcrumb.transport') },
            { label: note?.tripCode ?? noteNo, href: '/transport/trips' },
            { label: t('fr21.breadcrumb.deliveryNotes') },
          ]}
          title={t('fr21.preview.title', { no: noteNo })}
          actions={
            note ? (
              <div className={styles.headerActions}>
                <Button variant="secondary" leftIcon={<Icon name="download" size={16} />} onClick={download}>
                  {t('fr21.preview.download')}
                </Button>
                <Button onClick={print}>{t('fr21.preview.print')}</Button>
              </div>
            ) : undefined
          }
        />
      </div>

      {downloadError && (
        <div className={styles.noPrint}>
          <Callout tone="warn">{downloadError}</Callout>
        </div>
      )}

      {loading && <p className={styles.message}>{t('common.loading')}</p>}

      {!loading && (error || !note) && (
        <div className={styles.noPrint}>
          <Callout tone="warn">{t('fr21.preview.notFound')}</Callout>
          <p>
            <Link href="/transport/delivery-notes" className={buttonClassName({ variant: 'ghost' })}>
              {t('fr21.preview.back')}
            </Link>
          </p>
        </div>
      )}

      {note && (
        <article className={styles.sheet}>
          <header className={styles.docHeader}>
            <div className={styles.issuer}>
              <div className={styles.logo}>{t('fr21.doc.logo')}</div>
              <div>
                <p className={styles.issuerName}>{issuer.name}</p>
                <p className={styles.small}>
                  {issuer.address} · {issuer.phone} · {issuer.email} · {issuer.vatNo}
                </p>
              </div>
            </div>
            <div className={styles.docTitleBlock}>
              <h2 className={styles.docTitle}>{t('fr21.doc.title')}</h2>
              <p className={styles.small}>{note.noteNo}</p>
              <p className={styles.small}>{t('fr21.doc.date', { date: formatDate(note.issuedDate, locale) })}</p>
              <p className={styles.small}>{t('fr21.doc.trip', { code: note.tripCode })}</p>
            </div>
          </header>

          <section className={styles.boxes}>
            <div className={styles.box}>
              <p className={styles.boxLabel}>{t('fr21.doc.from')}</p>
              <p className={styles.boxLine}>{note.originSite}</p>
              <p className={styles.boxLine}>
                {t('fr21.doc.fellingPermit', { ref: note.fellingPermits.join(', ') || '-' })}
              </p>
            </div>
            <div className={styles.box}>
              <p className={styles.boxLabel}>{t('fr21.doc.to')}</p>
              <p className={styles.boxLine}>{note.destinationMill}</p>
              <p className={styles.boxLine}>
                {t('fr21.doc.receiver', { role: t('fr21.doc.defaultReceiver') })}
              </p>
            </div>
            <div className={styles.box}>
              <p className={styles.boxLabel}>{t('fr21.doc.transport')}</p>
              <p className={styles.kv}>
                <span className={styles.kvLabel}>{t('fr21.doc.vehicle')}</span>
                <span>{note.vehicleNo}</span>
              </p>
              <p className={styles.kv}>
                <span className={styles.kvLabel}>{t('fr21.doc.driver')}</span>
                <span>{note.driverName}</span>
              </p>
              <p className={styles.kv}>
                <span className={styles.kvLabel}>{t('fr21.doc.permit')}</span>
                <span className={styles.mono}>{note.permitRef || '-'}</span>
              </p>
            </div>
          </section>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t('fr21.doc.col.no')}</th>
                  <th>{t('fr21.doc.col.logId')}</th>
                  <th>{t('fr21.doc.col.tree')}</th>
                  <th>{t('fr21.doc.col.species')}</th>
                  <th className={styles.numCell}>{t('fr21.doc.col.length')}</th>
                  <th className={styles.numCell}>{t('fr21.doc.col.volume')}</th>
                </tr>
              </thead>
              <tbody>
                {note.lines.map((l) => (
                  <tr key={l.logId}>
                    <td>{l.position}</td>
                    <td className={styles.mono}>{l.logId}</td>
                    <td className={styles.mono}>{l.treeId}</td>
                    <td>{l.species}</td>
                    <td className={styles.numCell}>{l.lengthM.toFixed(1)}</td>
                    <td className={styles.numCell}>{l.volumeM3.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className={styles.total}>
              {t('fr21.doc.total', { count: note.totalLogs, volume: note.totalVolumeM3.toFixed(3) })}
            </p>
          </div>

          <footer className={styles.footerRow}>
            <div className={styles.verify}>
              <QRCodeSVG value={verificationCode(note)} size={88} />
              <div>
                <p className={styles.boxLabel}>{t('fr21.doc.verify')}</p>
                <p className={styles.small}>{t('fr21.doc.verifyHint')}</p>
              </div>
            </div>
            <div className={styles.signatures}>
              <div className={styles.signLine}>{t('fr21.doc.dispatchedBy')}</div>
              <div className={styles.signLine}>{t('fr21.doc.signDriver')}</div>
              <div className={styles.signLine}>{t('fr21.doc.receivedBy')}</div>
            </div>
          </footer>
        </article>
      )}
    </div>
  );
}
