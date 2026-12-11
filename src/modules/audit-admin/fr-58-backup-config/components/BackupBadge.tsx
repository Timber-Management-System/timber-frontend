import { useText } from '../hooks/useText';
import type { BackupStatus, BackupType } from '../types/backupConfig';
import styles from './BackupBadge.module.css';

type Tone = 'ok' | 'warn' | 'crit' | 'neutral';

const STATUS_TONE: Record<BackupStatus, Tone> = { SUCCESS: 'ok', RUNNING: 'warn', FAILED: 'crit' };
const TYPE_TONE: Record<BackupType, Tone> = { AUTO: 'neutral', MANUAL: 'warn', SAFETY: 'neutral' };

function Badge({ tone, label }: { tone: Tone; label: string }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{label}</span>;
}

export function StatusBadge({ status }: { status: BackupStatus }) {
  const t = useText();
  return <Badge tone={STATUS_TONE[status]} label={t(`backupConfig.backups.status.${status}`)} />;
}

export function TypeBadge({ type }: { type: BackupType }) {
  const t = useText();
  return <Badge tone={TYPE_TONE[type]} label={t(`backupConfig.backups.type.${type}`)} />;
}