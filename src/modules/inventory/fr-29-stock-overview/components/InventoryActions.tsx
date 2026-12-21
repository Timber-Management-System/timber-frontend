import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import { StockIcon } from './StockIcons';
import styles from '../styles/stock-overview.module.css';

export interface InventoryActionsProps {
  onAdjustment: () => void;
  onMovement: () => void;
}

export function InventoryActions({ onAdjustment, onMovement }: InventoryActionsProps) {
  const t = useT();
  return (
    <section className={styles.actionsPanel} aria-labelledby="inventory-actions-title">
      <div>
        <h2 id="inventory-actions-title" className={styles.actionsTitle}>
          {t('stockOverview.actions.title')}
        </h2>
        <p className={styles.panelHint}>{t('stockOverview.actions.hint')}</p>
      </div>
      <div className={styles.actionsButtons}>
        <Button variant="secondary" leftIcon={<Icon name="sliders" />} onClick={onAdjustment}>
          {t('stockOverview.actions.stockAdjustment')}
        </Button>
        <Button leftIcon={<StockIcon name="transfer" />} onClick={onMovement}>
          {t('stockOverview.actions.stockMovement')}
        </Button>
      </div>
    </section>
  );
}
