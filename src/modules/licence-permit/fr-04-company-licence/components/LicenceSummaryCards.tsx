import { Icon } from '@/shared/components/ui/Icon';
import { StatCard } from '@/shared/components/ui/StatCard'; // adjust path
import type { LicenceSummary } from '../types/companyLicence';
import styles from './LicenceSummaryCards.module.css';

interface LicenceSummaryCardsProps {
  summary: LicenceSummary;
}

export function LicenceSummaryCards({ summary }: LicenceSummaryCardsProps) {
  return (
    <section className={styles.grid} aria-label="Company licence summary">
      <StatCard
        title="Total licences"
        value={summary.total}
        icon={<Icon name="shield" size={18} />}
        tone="neutral"
      />

      <StatCard
        title="Active licences"
        value={summary.active}
        icon={<Icon name="check" size={18} />}
        tone="success"
      />

      <StatCard
        title="Expiring soon"
        value={summary.expiringSoon}
        icon={<Icon name="calendar" size={18} />}
        tone="warning"
      />

      <StatCard
        title="Expired licences"
        value={summary.expired}
        icon={<Icon name="box" size={18} />} // swap for an alert/x icon if your Icon set has one
        tone="danger"
      />
    </section>
  );
}