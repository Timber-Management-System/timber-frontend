
"use client";

import { Button } from "@/shared/components/ui/Button";

import type {
  CompanyLicence,
} from "../types/companyLicence";

import styles from "./CompanyLicencePage.module.css";

interface LicenceTableProps {
  licences: CompanyLicence[];
  onView: (id: string) => void;
}

export function LicenceTable({
  licences,
  onView,
}: LicenceTableProps) {
  return (
    <div className={styles.tableWrapper}>

      <table className={styles.table}>

        {/* Table headings */}
        <thead>
          <tr>
            <th>Licence number</th>
            <th>Licence type</th>
            <th>Issuing authority</th>
            <th>Issue date</th>
            <th>Expiry date</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>

          {/* Licence records */}
          {licences.map((licence) => (

            <tr key={licence.id}>

              <td>{licence.licenceNumber}</td>

              <td>{licence.licenceType}</td>

              <td>{licence.issuingAuthority}</td>

              <td>{licence.issueDate}</td>

              <td>{licence.expiryDate}</td>

              {/* Licence status */}
              <td>
                <span
                  className={`${styles.badge} ${
                    licence.status === "active"
                      ? styles.active
                      : licence.status === "expired"
                        ? styles.expired
                        : styles.expiring
                  }`}
                >
                  {licence.status === "active"
                    ? "Active"
                    : licence.status === "expired"
                      ? "Expired"
                      : "Expiring soon"}
                </span>
              </td>

              {/* View licence button */}
              <td>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onView(licence.id)}
                >
                  View
                </Button>
              </td>

            </tr>

          ))}

          {/* Empty state */}
          {licences.length === 0 && (
            <tr>
              <td colSpan={7}>
                No licence records found.
              </td>
            </tr>
          )}

        </tbody>

      </table>

    </div>
  );
}
