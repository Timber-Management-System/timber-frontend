'use client';

import { Dialog } from '@/shared/components/ui/Dialog';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';
import type { ReceivingLog } from '../types/live-receiving.types';
import styles from './receiving.module.css';

interface RemoveLogModalProps {
  log: ReceivingLog;
  onClose: () => void;
  onConfirm: () => void;
  busy?: boolean;
}

export default function RemoveLogModal({ log, onClose, onConfirm, busy = false }: RemoveLogModalProps) {
  const t = useT();
  const tOr = useTranslateOr();
  const tr = (key: string, fallback: string) => tOr(`logReceiving.${key}`, fallback);
  const real = log.databaseId != null;
  const measurement = real ? log.girthCm : log.diameter;
  const details = [
    [tr('logId', 'Log ID'), log.id],
    [tr('treeId', 'Tree ID'), log.treeId],
    [tr('species', 'Species'), log.species],
    [real ? tr('girth', 'Girth (cm)') : tr('diameter', 'Diameter (cm)'), measurement ?? '—'],
    [tr('length', 'Length (m)'), log.length ?? '—'],
    [tr('volume', 'Volume (m³)'), log.volume?.toFixed(3) ?? '—'],
  ];

  return (
    <Dialog open size="sm" title={tr('removeTitle', 'Remove verified log?')} onClose={onClose}
      description={tr('removeDescription', 'Review the log details before removing.')}
      dismissible={!busy}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy}>{t('common.cancel')}</Button>
        <Button variant="danger" onClick={onConfirm} loading={busy}>{tr('removeLog', 'Remove Log')}</Button>
      </>}
    >
      <dl className={styles.dialogDetails}>
        {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <Callout tone="warn">{tr('removeHint', 'This log will be removed from the receipt and must be verified again before completion.')}</Callout>
    </Dialog>
  );
}
