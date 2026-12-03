import { Icon, type IconName } from '@/shared/components/ui/Icon';

import styles from './styles.module.css';

export function StatCard({
  label,
  value,
  unit,
  foot,
  icon,
  tone,
}: {
  label: string;
  value: string | number;
  unit?: string;
  foot: string;
  icon: IconName;
  tone?: 'amber' | 'crit';
}) {
  const iconClass = [styles.statIcon, tone === 'amber' && styles.statIconAmber, tone === 'crit' && styles.statIconCrit]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={styles.stat}>
      <div className={styles.statTop}>
        {label}
        <span className={iconClass}>
          <Icon name={icon} />
        </span>
      </div>
      <div className={styles.statValue}>
        {value}
        {unit && <span className={styles.statUnit}>{unit}</span>}
      </div>
      <div className={styles.statFoot}>{foot}</div>
    </div>
  );
}

export function Toast({ message, tone = 'ok' }: { message: string; tone?: 'ok' | 'warn' | 'critical' }) {
  const cls = [styles.toast, tone === 'warn' && styles.toastWarn, tone === 'critical' && styles.toastCritical]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls} role="status">
      {message}
    </div>
  );
}
