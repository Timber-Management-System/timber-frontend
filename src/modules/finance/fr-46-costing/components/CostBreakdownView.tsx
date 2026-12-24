import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Icon } from '@/shared/components/ui/Icon';

import type { BatchCost } from '../types/costing.types';
import { formatCurrency, totals } from '../utils';
import styles from './CostBreakdownView.module.css';

export function CostBreakdownView({ orders }: { orders: BatchCost[] }) {
  const { total: totalCost, categories: costCategories } = totals(orders);

  const highestCost = costCategories.reduce((highest, category) =>
    category.amount > highest.amount ? category : highest,
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Cost Breakdown"
        description="Review how production costs are distributed across different categories."
      />

      <section className={styles.summaryGrid}>
        <Card className={styles.summaryCard}>
          <div className={styles.summaryTop}>
            <span className={styles.summaryIcon}>
              <Icon name="wallet" size={20} />
            </span>
            <span className={styles.summaryLabel}>Total Production Cost</span>
          </div>

          <strong className={styles.summaryValue}>{formatCurrency(totalCost)}</strong>

          <span className={styles.summaryNote}>Across all cost categories</span>
        </Card>

        <Card className={styles.summaryCard}>
          <div className={styles.summaryTop}>
            <span className={styles.summaryIcon}>
              <Icon name="chart" size={20} />
            </span>
            <span className={styles.summaryLabel}>Cost Categories</span>
          </div>

          <strong className={styles.summaryValue}>{String(costCategories.length).padStart(2, '0')}</strong>

          <span className={styles.summaryNote}>Recorded production categories</span>
        </Card>

        <Card className={styles.summaryCard}>
          <div className={styles.summaryTop}>
            <span className={styles.summaryIcon}>
              <Icon name="factory" size={20} />
            </span>
            <span className={styles.summaryLabel}>Highest Cost</span>
          </div>

          <strong className={styles.summaryValue}>
            {totalCost > 0 ? highestCost.label.replace(' Cost', '') : '—'}
          </strong>

          <span className={styles.summaryNote}>{highestCost.percentage}% of total production cost</span>
        </Card>
      </section>

      <Card title="Production Cost Breakdown" subtitle="Cost amount and percentage contribution by category">
        <div className={styles.distribution}>
          {costCategories.map((category) => (
            <div className={styles.distributionItem} key={category.label}>
              <div className={styles.categoryInfo}>
                <span className={styles.categoryIcon}>
                  <Icon name={category.icon} size={21} />
                </span>

                <div className={styles.categoryText}>
                  <strong>{category.label}</strong>
                  <span>{category.description}</span>
                </div>
              </div>

              <div className={styles.costDetails}>
                <strong className={styles.categoryAmount}>{formatCurrency(category.amount)}</strong>

                <Badge tone="neutral">{category.percentage}%</Badge>
              </div>

              <div className={styles.progressSection}>
                <div
                  className={styles.progressTrack}
                  role="progressbar"
                  aria-label={`${category.label} percentage`}
                  aria-valuenow={category.percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={styles.progressFill}
                    style={{
                      width: `${category.percentage}%`,
                    }}
                  />
                </div>

                <span className={styles.progressLabel}>{category.percentage}% contribution</span>
              </div>
            </div>
          ))}
        </div>

        <div className={styles.totalRow}>
          <div className={styles.totalLabel}>
            <span>Total Production Cost</span>
            <small>Combined value of all categories</small>
          </div>

          <strong>{formatCurrency(totalCost)}</strong>
        </div>
      </Card>
    </div>
  );
}
