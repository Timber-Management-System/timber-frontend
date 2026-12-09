'use client';

import { Button, type ButtonProps } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { fieldCaptureActions, isWaiting, useFieldCapture } from '../hooks/useFieldCapture';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

/** "Sync now" – greyed out as "Sync now (offline)" without a connection (wireframes S-04.1 / S-04.7). */
export function SyncNowButton(props: Omit<ButtonProps, 'onClick' | 'children'>) {
  const t = useT();
  const online = useOnlineStatus();
  const { entries, syncing } = useFieldCapture();
  const waiting = entries.some(isWaiting);

  return (
    <Button
      {...props}
      onClick={() => void fieldCaptureActions.syncNow()}
      disabled={!online || !waiting || props.disabled}
      loading={syncing}
      leftIcon={<Icon name={online ? 'refresh' : 'wifiOff'} size={16} />}
    >
      {syncing
        ? t('offlineCapture.sync.syncing')
        : online
          ? t('offlineCapture.sync.now')
          : t('offlineCapture.sync.offline')}
    </Button>
  );
}
