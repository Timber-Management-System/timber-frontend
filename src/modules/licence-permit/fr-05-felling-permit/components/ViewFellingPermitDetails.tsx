"use client";

import { Button } from "@/shared/components/ui/Button";

import {
  useT,
  useLocale,
} from "@/web-requirements/wr-08-multi-language";

import { PermitDocumentUpload } from "./PermitDocumentUpload";

import type {
  FellingPermit,
  PermitStatus,
} from "../types/fellingPermit";

import styles from "./ViewFellingPermitDetails.module.css";

interface ViewFellingPermitDetailsProps {
  permit: FellingPermit;
  uploading: boolean;
  uploadError?: string | null;
  onClearUploadError?: () => void;
  onBack: () => void;
  onEdit: () => void;
  onUploadDocument: (
    file: File
  ) => Promise<boolean>;
}

// Get the correct status badge style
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

export function ViewFellingPermitDetails({
  permit,
  uploading,
  uploadError,
  onClearUploadError,
  onBack,
  onEdit,
  onUploadDocument,
}: ViewFellingPermitDetailsProps) {

  // WR-08 multilingual support
  const t = useT();
  const locale = useLocale();

  // Translate permit status
  const statusLabel = t(
    `fr05.status.${permit.status}`
  );

  // Format volume using the active language
  function formatVolume(
    volume: number
  ): string {
    return new Intl.NumberFormat(
      `${locale}-LK`,
      {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      }
    ).format(volume);
  }

  // Download an attached document
  function handleDownload(
    fileUrl: string,
    fileName: string
  ) {
    const link = document.createElement("a");

    link.href = fileUrl;
    link.download = fileName;

    document.body.appendChild(link);

    link.click();

    link.remove();
  }

  return (
    <div className={styles.detailsContainer}>

      {/* Back navigation */}
      <div className={styles.backNavigation}>
        <Button
          type="button"
          variant="secondary"
          disabled={uploading}
          onClick={onBack}
        >
          ← {t("fr05.actions.backToPermits")}
        </Button>
      </div>

      <section className={styles.detailsCard}>

        {/* Page header */}
        <header className={styles.header}>
          <div>
            <h1>
              {t("fr05.details.title")}
            </h1>

            <p>{permit.permitNumber}</p>
          </div>

          <span
            className={`${styles.badge} ${getStatusClass(
              permit.status
            )}`}
          >
            <span
              className={styles.statusDot}
              aria-hidden="true"
            />

            {statusLabel}
          </span>
        </header>

        {/* Permit information */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            {t("fr05.details.permitInformation")}
          </h2>

          <dl className={styles.detailsGrid}>

            {/* Permit number */}
            <div className={styles.detailItem}>
              <dt>
                {t("fr05.table.permitNumber")}
              </dt>

              <dd>{permit.permitNumber}</dd>
            </div>

            {/* Issuing authority */}
            <div className={styles.detailItem}>
              <dt>
                {t("fr05.table.authority")}
              </dt>

              <dd>{permit.issuingAuthority}</dd>
            </div>

            {/* Site name */}
            <div className={styles.detailItem}>
              <dt>
                {t("fr05.table.site")}
              </dt>

              <dd>{permit.siteName}</dd>
            </div>

            {/* Site ID */}
            <div className={styles.detailItem}>
              <dt>
                {t("fr05.details.siteId")}
              </dt>

              <dd>{permit.siteId}</dd>
            </div>

            {/* Lot ID */}
            <div className={styles.detailItem}>
              <dt>
                {t("fr05.table.lot")}
              </dt>

              <dd>{permit.lotId || "—"}</dd>
            </div>

            {/* Status */}
            <div className={styles.detailItem}>
              <dt>
                {t("fr05.table.status")}
              </dt>

              <dd>{statusLabel}</dd>
            </div>

            {/* Issue date */}
            <div className={styles.detailItem}>
              <dt>
                {t("fr05.table.issueDate")}
              </dt>

              <dd>{permit.issueDate}</dd>
            </div>

            {/* Expiry date */}
            <div className={styles.detailItem}>
              <dt>
                {t("fr05.table.expiryDate")}
              </dt>

              <dd>{permit.expiryDate}</dd>
            </div>

          </dl>
        </section>

        {/* Approved timber species */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            {t("fr05.details.speciesTitle")}
          </h2>

          <p className={styles.sectionDescription}>
            {t("fr05.details.speciesDescription")}
          </p>

          <div className={styles.tableWrapper}>
            <table className={styles.speciesTable}>
              <thead>
                <tr>
                  <th scope="col">
                    {t("fr05.details.rowNumber")}
                  </th>

                  <th scope="col">
                    {t("fr05.form.species")}
                  </th>

                  <th scope="col">
                    {t("fr05.form.permittedVolume")}
                  </th>
                </tr>
              </thead>

              <tbody>
                {permit.species.map(
                  (item, index) => (
                    <tr key={item.speciesName}>
                      <td>{index + 1}</td>

                      <td>{item.speciesName}</td>

                      <td>
                        {formatVolume(
                          item.permittedVolume
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>

          {/* Total permitted volume */}
          <div className={styles.totalVolume}>
            <span>
              {t("fr05.form.totalVolume")}
            </span>

            <strong>
              {formatVolume(
                permit.permittedVolume
              )}{" "}
              m³
            </strong>
          </div>
        </section>

        {/* Remarks */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            {t("fr05.details.remarks")}
          </h2>

          <div className={styles.remarks}>
            {permit.remarks?.trim() ||
              t("fr05.details.noRemarks")}
          </div>
        </section>

        {/* Supporting documents */}
        <section className={styles.section}>

          {/* Documents section header */}
          <div className={styles.documentHeader}>
            <div>
              <h2 className={styles.sectionTitle}>
                {t("fr05.details.documentsTitle")}
              </h2>

              <p className={styles.sectionDescription}>
                {t(
                  "fr05.details.documentsDescription"
                )}
              </p>
            </div>

            <span className={styles.documentCount}>
              {t("fr05.details.documentCount", {
                count: permit.documents.length,
              })}
            </span>
          </div>

          {/* Document upload component */}
          <PermitDocumentUpload
            uploading={uploading}
            apiError={uploadError}
            onClearApiError={onClearUploadError}
            onUpload={onUploadDocument}
          />

          {/* Attached documents */}
          <h2 className={styles.sectionTitle}>
            {t("fr05.details.attachedDocuments")}
          </h2>

          {permit.documents.length === 0 ? (

            /* Empty documents state */
            <div className={styles.emptyDocuments}>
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

                <path d="M8 13h8" />

                <path d="M8 17h8" />
              </svg>

              <h3>
                {t("fr05.details.noDocuments")}
              </h3>

              <p>
                {t(
                  "fr05.details.noDocumentsDescription"
                )}
              </p>
            </div>

          ) : (

            /* Document list */
            <div className={styles.documentList}>
              {permit.documents.map(
                (item) => (
                  <article
                    key={item.id}
                    className={styles.documentItem}
                  >
                    <div
                      className={styles.documentInfo}
                    >
                      <svg
                        width="26"
                        height="26"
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
                      </svg>

                      <div>
                        <strong>
                          {item.fileName}
                        </strong>

                        <p>
                          {t(
                            "fr05.details.documentType"
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Download button */}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      aria-label={t(
                        "fr05.details.downloadLabel",
                        {
                          fileName: item.fileName,
                        }
                      )}
                      onClick={() =>
                        handleDownload(
                          item.fileUrl,
                          item.fileName
                        )
                      }
                    >
                      {t("fr05.actions.download")}
                    </Button>
                  </article>
                )
              )}
            </div>
          )}
        </section>

        {/* Page actions */}
        <footer className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            disabled={uploading}
            onClick={onBack}
          >
            {t("fr05.actions.back")}
          </Button>

          <Button
            type="button"
            disabled={uploading}
            onClick={onEdit}
          >
            {t("fr05.actions.edit")}
          </Button>
        </footer>

      </section>
    </div>
  );
}
