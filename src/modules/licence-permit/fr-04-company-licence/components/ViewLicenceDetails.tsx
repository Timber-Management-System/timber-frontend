
"use client";

import { Button } from "@/shared/components/ui/Button";

import { LicenceDocumentUpload } from "./LicenceDocumentUpload";

import type {
  CompanyLicence,
  LicenceDocument,
} from "../types/companyLicence";

import styles from "./ViewLicenceDetails.module.css";

interface ViewLicenceDetailsProps {
  licence: CompanyLicence;
  onBack: () => void;
  onEdit: () => void;
  onUploadDocument: (file: File) => Promise<boolean>;
  uploading: boolean;
}

export function ViewLicenceDetails({
  licence,
  onBack,
  onEdit,
  onUploadDocument,
  uploading,
}: ViewLicenceDetailsProps) {

  const statusLabel =
    licence.status === "active"
      ? "Active"
      : licence.status === "expired"
        ? "Expired"
        : "Expiring soon";

  const statusClass =
    licence.status === "active"
      ? styles.active
      : licence.status === "expired"
        ? styles.expired
        : styles.expiring;

  // Identify document type
  function getDocumentType(fileName: string) {
    const extension = fileName
      .split(".")
      .pop()
      ?.toLowerCase();

    if (extension === "pdf") {
      return "PDF document";
    }

    if (
      extension === "jpg" ||
      extension === "jpeg" ||
      extension === "png"
    ) {
      return "Image document";
    }

    return "Supporting document";
  }

  // Download supporting document
  function handleDownload(
    licenceDocument: LicenceDocument
  ) {
    const link = document.createElement("a");

    link.href = licenceDocument.fileUrl;
    link.download = licenceDocument.fileName;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className={styles.container}>

      {/* Page header */}
      <header className={styles.header}>

        <Button
          type="button"
          variant="secondary"
          onClick={onBack}
          disabled={uploading}
        >
          Back to company licences
        </Button>

        <h1 className={styles.title}>
          Company Licence Details
        </h1>

        <p className={styles.description}>
          View company licence information and
          supporting documents.
        </p>

      </header>

      {/* Licence information */}
      <section className={styles.card}>

        <div className={styles.cardHeader}>

          <div>
            <p className={styles.label}>
              Licence number
            </p>

            <h2 className={styles.licenceNumber}>
              {licence.licenceNumber}
            </h2>
          </div>

          <span
            className={`${styles.badge} ${statusClass}`}
          >
            {statusLabel}
          </span>

        </div>

        <div className={styles.detailsGrid}>

          <div className={styles.field}>
            <span className={styles.label}>
              Licence type
            </span>
            <p>{licence.licenceType}</p>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>
              Issuing authority
            </span>
            <p>{licence.issuingAuthority}</p>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>
              Issue date
            </span>
            <p>{licence.issueDate}</p>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>
              Expiry date
            </span>
            <p>{licence.expiryDate}</p>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>
              Status
            </span>
            <p>{statusLabel}</p>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>
              Number of documents
            </span>
            <p>{licence.documents.length}</p>
          </div>

        </div>

        {/* Remarks */}
        <div className={styles.remarks}>
          <span className={styles.label}>
            Remarks
          </span>

          <p>
            {licence.remarks || "No remarks provided."}
          </p>
        </div>

      </section>

      {/* Supporting documents */}
      <section className={styles.card}>

        {/* Supporting documents header */}
        <div className={styles.sectionHeader}>

          <div className={styles.sectionIcon}>
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
              <path d="M3 11h18" />
            </svg>
          </div>

          <div>
            <h2 className={styles.sectionTitle}>
              Supporting documents
            </h2>

            <p className={styles.sectionDescription}>
              Manage licence certificates and official
              supporting documents.
            </p>
          </div>

        </div>

        {/* Upload component */}
        <LicenceDocumentUpload
          onUpload={onUploadDocument}
        />

        {/* Uploaded documents heading */}
        <div className={styles.documentsHeader}>

          <div>
            <h3 className={styles.documentsTitle}>
              Uploaded documents
            </h3>

            <p className={styles.documentsDescription}>
              Documents attached to this company licence.
            </p>
          </div>

          <span className={styles.documentCount}>
            {licence.documents.length}{" "}
            {licence.documents.length === 1
              ? "document"
              : "documents"}
          </span>

        </div>

        {/* Empty state */}
        {licence.documents.length === 0 ? (

          <div className={styles.emptyState}>

            <div className={styles.emptyIcon}>
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
                <path d="M9 14h6M12 11v6" />
              </svg>
            </div>

            <h4>No documents uploaded yet</h4>

            <p>
              Upload a supporting document using
              the upload area above.
            </p>

          </div>

        ) : (

          <div className={styles.documentList}>

            {licence.documents.map((licenceDocument) => {

              const documentType = getDocumentType(
                licenceDocument.fileName
              );

              const isImage =
                documentType === "Image document";

              return (
                <div
                  key={licenceDocument.id}
                  className={styles.documentItem}
                >

                  {/* Document icon */}
                  <div className={styles.documentIcon}>

                    {isImage ? (

                      <svg
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect
                          x="3"
                          y="3"
                          width="18"
                          height="18"
                          rx="2"
                        />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="m21 15-5-5L5 21" />
                      </svg>

                    ) : (

                      <svg
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                        <path d="M14 2v6h6M8 13h8M8 17h8" />
                      </svg>

                    )}

                  </div>

                  {/* Document information */}
                  <div className={styles.documentInfo}>

                    <span className={styles.documentName}>
                      {licenceDocument.fileName}
                    </span>

                    <span className={styles.documentType}>
                      {documentType}
                    </span>

                    <span className={styles.documentStatus}>

                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="m8 12 3 3 5-6" />
                      </svg>

                      Attached to licence

                    </span>

                  </div>

                  {/* Download button */}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      handleDownload(licenceDocument)
                    }
                  >
                    <span className={styles.downloadContent}>

                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12 3v12" />
                        <path d="m7 10 5 5 5-5" />
                        <path d="M4 16v4h16v-4" />
                      </svg>

                      Download

                    </span>
                  </Button>

                </div>
              );
            })}

          </div>

        )}

      </section>

      {/* Footer actions */}
      <div className={styles.actions}>

        <Button
          type="button"
          variant="secondary"
          onClick={onBack}
          disabled={uploading}
        >
          Back
        </Button>

        <Button
          type="button"
          onClick={onEdit}
          disabled={uploading}
        >
          Edit licence
        </Button>

      </div>

    </div>
  );
}
