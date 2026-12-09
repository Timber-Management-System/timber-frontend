
import type {
  LicenceSummary,
} from "../types/companyLicence";

import styles from "./CompanyLicencePage.module.css";

interface LicenceSummaryCardsProps {
  summary: LicenceSummary;
}

export function LicenceSummaryCards({
  summary,
}: LicenceSummaryCardsProps) {

  return (
    <section
      className={styles.summaryGrid}
      aria-label="Company licence summary"
    >

      {/* Total licences */}
      <div className={styles.card}>
        <p>Total licences</p>

        <h2>{summary.total}</h2>
      </div>

      {/* Active licences */}
      <div className={styles.card}>
        <p>Active licences</p>

        <h2 className={styles.activeText}>
          {summary.active}
        </h2>
      </div>

      {/* Expiring soon licences */}
      <div className={styles.card}>
        <p>Expiring soon</p>

        <h2 className={styles.warningText}>
          {summary.expiringSoon}
        </h2>
      </div>

      {/* Expired licences */}
      <div className={styles.card}>
        <p>Expired licences</p>

        <h2 className={styles.expiredText}>
          {summary.expired}
        </h2>
      </div>

    </section>
  );
}
