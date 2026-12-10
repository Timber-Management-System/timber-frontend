
"use client";

import { Button } from "@/shared/components/ui/Button";

import {
  useT,
  useLocale,
} from "@/web-requirements/wr-08-multi-language";

import type {
  FellingPermit,
  PermitStatus,
} from "../types/fellingPermit";

import styles from "./FellingPermitPage.module.css";

interface PermitTableProps {
  permits: FellingPermit[];
  onView: (id: string) => void;
}

function getStatusClass(
  status: PermitStatus
): string {
  switch (status) {
    case "active":
      return styles.activeBadge;

    case "expiring-soon":
      return styles.expiringBadge;

    case "expired":
      return styles.expiredBadge;
  }
}

export function PermitTable({
  permits,
  onView,
}: PermitTableProps) {
  const t = useT();
  const locale = useLocale();

  const numberLocale = `${locale}-LK`;

  function formatVolume(
    volume: number
  ): string {
    return new Intl.NumberFormat(
      numberLocale,
      {
        maximumFractionDigits: 3,
      }
    ).format(volume);
  }

  return (
    <div className={styles.tableWrapper}>
      <table className={styles.table}>

        {/* Table headings */}
        <thead>
          <tr>
            <th scope="col">
              {t("fr05.table.permitNumber")}
            </th>

            <th scope="col">
              {t("fr05.table.site")}
            </th>

            <th scope="col">
              {t("fr05.table.lot")}
            </th>

            <th scope="col">
              {t("fr05.table.species")}
            </th>

            <th scope="col">
              {t("fr05.table.volume")}
            </th>

            <th scope="col">
              {t("fr05.table.authority")}
            </th>

            <th scope="col">
              {t("fr05.table.issueDate")}
            </th>

            <th scope="col">
              {t("fr05.table.expiryDate")}
            </th>

            <th scope="col">
              {t("fr05.table.status")}
            </th>

            <th scope="col">
              {t("fr05.table.actions")}
            </th>
          </tr>
        </thead>

        <tbody>

          {/* Empty records state */}
          {permits.length === 0 ? (
            <tr>
              <td
                colSpan={10}
                className={styles.emptyCell}
              >
                <div className={styles.emptyState}>
                  <svg
                    width="36"
                    height="36"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />

                    <path d="M14 2v6h6" />

                    <path d="M9 13h6" />

                    <path d="M9 17h6" />
                  </svg>

                  <h3>
                    {t("fr05.table.empty")}
                  </h3>

                  <p>
                    {t(
                      "fr05.table.emptyDescription"
                    )}
                  </p>
                </div>
              </td>
            </tr>

          ) : (

            /* Permit records */
            permits.map((permit) => (
              <tr key={permit.id}>

                {/* Permit number */}
                <td className={styles.permitNumber}>
                  {permit.permitNumber}
                </td>

                {/* Site */}
                <td>
                  <div className={styles.siteInfo}>
                    <span>
                      {permit.siteName}
                    </span>

                    <small>
                      {permit.siteId}
                    </small>
                  </div>
                </td>

                {/* Lot */}
                <td>
                  {permit.lotId || "—"}
                </td>

                {/* Timber species */}
                <td className={styles.speciesCell}>
                  {permit.species
                    .map(
                      (item) => item.speciesName
                    )
                    .join(", ")}
                </td>

                {/* Permitted volume */}
                <td className={styles.volumeCell}>
                  {formatVolume(
                    permit.permittedVolume
                  )}
                </td>

                {/* Issuing authority */}
                <td>
                  {permit.issuingAuthority}
                </td>

                {/* Issue date */}
                <td>
                  {permit.issueDate}
                </td>

                {/* Expiry date */}
                <td>
                  {permit.expiryDate}
                </td>

                {/* Permit status */}
                <td>
                  <span
                    className={`${styles.badge} ${getStatusClass(
                      permit.status
                    )}`}
                  >
                    <span
                      className={styles.statusDot}
                      aria-hidden="true"
                    />

                    {t(
                      `fr05.status.${permit.status}`
                    )}
                  </span>
                </td>

                {/* View action */}
                <td>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label={t(
                      "fr05.table.viewLabel",
                      {
                        number: permit.permitNumber,
                      }
                    )}
                    onClick={() =>
                      onView(permit.id)
                    }
                  >
                    {t("fr05.actions.view")}
                  </Button>
                </td>

              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
