import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { StockIcon } from './StockIcons';
import styles from '../styles/stock-overview.module.css';

export interface InventoryActionsProps {
  onAdjustment: () => void;
  onMovement: () => void;
}

export function InventoryActions({ onAdjustment, onMovement }: InventoryActionsProps) {
  return (
    <section className={styles.actionsPanel} aria-labelledby="inventory-actions-title">
      <div>
        <h2 id="inventory-actions-title" className={styles.actionsTitle}>
          Inventory Actions
        </h2>
        <p className={styles.panelHint}>Adjust quantities or record movements with a complete audit trail.</p>
      </div>
      <div className={styles.actionsButtons}>
        <Button variant="secondary" leftIcon={<Icon name="sliders" />} onClick={onAdjustment}>
          Stock Adjustment
        </Button>
        <Button leftIcon={<StockIcon name="transfer" />} onClick={onMovement}>
          Stock Movement
        </Button>
      </div>
    </section>
  );
}
