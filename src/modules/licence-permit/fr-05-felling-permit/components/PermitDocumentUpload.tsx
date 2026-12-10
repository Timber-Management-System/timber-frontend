
"use client";

import { useRef, useState } from "react";

import type {
  ChangeEvent,
  DragEvent,
} from "react";

import { Button } from "@/shared/components/ui/Button";

import {
  useT,
  useLocale,
} from "@/web-requirements/wr-08-multi-language";

import styles from "./PermitDocumentUpload.module.css";

interface PermitDocumentUploadProps {
  uploading: boolean;

  apiError?: string | null;
  onClearApiError?: () => void;

  onUpload: (
    file: File
  ) => Promise<boolean>;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

// Validate file and return translation key
function validateFile(file: File): string {
  if (!ALLOWED_FILE_TYPES.includes(file.type)) {
    return "fr05.documents.invalidType";
  }

  if (file.size === 0) {
    return "fr05.documents.emptyFile";
  }

  if (file.size > MAX_FILE_SIZE) {
    return "fr05.documents.fileTooLarge";
  }

  return "";
}

export function PermitDocumentUpload({
  uploading,
  apiError,
  onClearApiError,
  onUpload,
}: PermitDocumentUploadProps) {

  // WR-08 multilingual support
  const t = useT();
  const locale = useLocale();

  const fileInputRef =
    useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] =
    useState<File | null>(null);

  const [isDragging, setIsDragging] =
    useState(false);

  // Store translation keys instead of messages
  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // Prioritize API errors over generic local errors
  const displayedError = apiError || error;

  // Clear local and API messages
  function clearMessages() {
    setError("");
    setSuccess("");
    onClearApiError?.();
  }

  // Format file size using active language
  function formatFileSize(
    size: number
  ): string {
    if (size < 1024) {
      return `${new Intl.NumberFormat(
        `${locale}-LK`
      ).format(size)} B`;
    }

    if (size < 1024 * 1024) {
      return `${new Intl.NumberFormat(
        `${locale}-LK`,
        {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }
      ).format(size / 1024)} KB`;
    }

    return `${new Intl.NumberFormat(
      `${locale}-LK`,
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    ).format(
      size / (1024 * 1024)
    )} MB`;
  }

  // Select a valid document
  function selectFile(file: File) {
    clearMessages();

    const validationError =
      validateFile(file);

    if (validationError) {
      setSelectedFile(null);
      setError(validationError);
      return;
    }

    setSelectedFile(file);
  }

  // Browse files
  function handleBrowse() {
    if (!uploading) {
      fileInputRef.current?.click();
    }
  }

  // Handle file input
  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (file && !uploading) {
      selectFile(file);
    }

    // Allow the same file to be selected again
    event.target.value = "";
  }

  // Drag over upload area
  function handleDragOver(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();

    if (!uploading) {
      setIsDragging(true);
    }
  }

  // Drag leave
  function handleDragLeave(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();

    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(
        event.relatedTarget
      )
    ) {
      return;
    }

    setIsDragging(false);
  }

  // Drop document
  function handleDrop(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    setIsDragging(false);

    if (uploading) {
      return;
    }

    const files = event.dataTransfer.files;

    if (files.length > 1) {
      clearMessages();

      setSelectedFile(null);

      setError(
        "fr05.documents.multipleFiles"
      );

      return;
    }

    const file = files[0];

    if (file) {
      selectFile(file);
    }
  }

  // Cancel selected file
  function handleCancel() {
    if (uploading) {
      return;
    }

    setSelectedFile(null);
    clearMessages();

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // Upload document
  async function handleUpload() {
    if (!selectedFile || uploading) {
      return;
    }

    clearMessages();

    const validationError =
      validateFile(selectedFile);

    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      const uploaded =
        await onUpload(selectedFile);

      if (uploaded) {
        setSelectedFile(null);

        onClearApiError?.();

        setSuccess(
          "fr05.documents.uploadSuccess"
        );

        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      } else {
        // Fallback when no specific API error exists
        setError(
          "fr05.documents.uploadError"
        );
      }
    } catch {
      setError(
        "fr05.documents.unexpectedError"
      );
    }
  }

  return (
    <div className={styles.container}>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className={styles.hiddenInput}
        onChange={handleFileChange}
        disabled={uploading}
        aria-label={t(
          "fr05.documents.fileInputLabel"
        )}
      />

      {/* Drag and drop area */}
      <div
        className={[
          styles.dropZone,
          isDragging ? styles.dragging : "",
          uploading ? styles.disabled : "",
        ].join(" ")}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-busy={uploading}
      >
        <div className={styles.uploadIcon}>
          <svg
            width="38"
            height="38"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />

            <path d="m17 8-5-5-5 5" />

            <path d="M12 3v12" />
          </svg>
        </div>

        <h3>
          {t("fr05.documents.dropTitle")}
        </h3>

        <p>
          {t(
            "fr05.documents.dropDescription"
          )}
        </p>

        <Button
          type="button"
          variant="secondary"
          onClick={handleBrowse}
          disabled={uploading}
        >
          {t("fr05.documents.browse")}
        </Button>

        <span className={styles.fileHint}>
          {t("fr05.documents.fileHint")}
        </span>
      </div>

      {/* Selected document preview */}
      {selectedFile && (
        <div className={styles.selectedFile}>
          <div className={styles.fileInfo}>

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
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />

              <path d="M14 2v6h6" />

              <path d="M8 13h8" />

              <path d="M8 17h8" />
            </svg>

            <div>
              <strong>
                {selectedFile.name}
              </strong>

              <p>
                {formatFileSize(
                  selectedFile.size
                )}
              </p>
            </div>
          </div>

          <div className={styles.actions}>
            <Button
              type="button"
              variant="secondary"
              disabled={uploading}
              onClick={handleCancel}
            >
              {t("fr05.actions.cancel")}
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={uploading}
              onClick={() => {
                void handleUpload();
              }}
            >
              {uploading
                ? t("fr05.documents.uploading")
                : t("fr05.documents.upload")}
            </Button>
          </div>
        </div>
      )}

      {/* Translated local or API error message */}
      {displayedError && (
        <div
          className={styles.errorMessage}
          role="alert"
        >
          {t(displayedError)}
        </div>
      )}

      {/* Success message */}
      {success && !displayedError && (
        <div
          className={styles.successMessage}
          role="status"
        >
          {t(success)}
        </div>
      )}
    </div>
  );
}
