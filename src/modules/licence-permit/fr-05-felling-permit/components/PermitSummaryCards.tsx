
"use client";

import {
  useT,
} from "@/web-requirements/wr-08-multi-language";

import type {
  PermitSummary,
} from "../types/fellingPermit";

import styles from "./FellingPermitPage.module.css";

interface PermitSummaryCardsProps {
  summary: PermitSummary;
}

export function PermitSummaryCards({
  summary,
}: PermitSummaryCardsProps) {
  const t = useT();

  return (
    <section
      className={styles.summaryGrid}
      aria-label={t("fr05.records")}
    >
      {/* Total permits */}
      <article className={styles.summaryCard}>
        <p>{t("fr05.summary.total")}</p>

        <h2 className={styles.totalText}>
          {summary.total}
        </h2>
      </article>

      {/* Active permits */}
      <article className={styles.summaryCard}>
        <p>{t("fr05.summary.active")}</p>

        <h2 className={styles.activeText}>
          {summary.active}
        </h2>
      </article>

      {/* Expiring permits */}
      <article className={styles.summaryCard}>
        <p>{t("fr05.summary.expiring")}</p>

        <h2 className={styles.warningText}>
          {summary.expiringSoon}
        </h2>
      </article>

      {/* Expired permits */}
      <article className={styles.summaryCard}>
        <p>{t("fr05.summary.expired")}</p>

        <h2 className={styles.expiredText}>
          {summary.expired}
        </h2>
      </article>
    </section>
  );
}
