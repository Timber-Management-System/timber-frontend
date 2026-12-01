/** Space for the map from WR-06 (Map view of sites and trees). Shown until that module is ready. */
import { Icon } from '@/shared/components/ui/Icon';

import styles from './SiteLot.module.css';

export function MapPlaceholder({ label, tall }: { label: string; tall?: boolean }) {
  return (
    <div className={[styles.map, tall && styles.mapTall].filter(Boolean).join(' ')} role="img" aria-label={label}>
      <Icon name="mapPin" size={22} />
      <span>{label}</span>
    </div>
  );
}
