
"use client";

import { useRef, useState } from "react";

import type {
  ChangeEvent,
  DragEvent,
} from "react";

import { Button } from "@/shared/components/ui/Button";

import styles from "./LicenceDocumentUpload.module.css";

interface LicenceDocumentUploadProps {
  onUpload: (file: File) => Promise<boolean>;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

export function LicenceDocumentUpload({
  onUpload,
}: LicenceDocumentUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] =
    useState<File | null>(null);

  const [uploading, setUploading] = useState(false);

  const [isDragging, setIsDragging] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  // Validate selected document
  function validateFile(file: File) {
    setError("");
    setSuccess("");
    setSelectedFile(null);

    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      setError(
        "Only PDF, JPG, JPEG and PNG files are allowed."
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("File size must not exceed 5 MB.");
      return;
    }

    if (file.size === 0) {
      setError("The selected file is empty.");
      return;
    }

    setSelectedFile(file);
  }

  // Browse files
  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (file && !uploading) {
      validateFile(file);
    }

    event.target.value = "";
  }

  // Drag document over upload area
  function handleDragOver(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();

    if (!uploading) {
      setIsDragging(true);
    }
  }

  // Leave upload area
  function handleDragLeave(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    setIsDragging(false);
  }

  // Drop document
  function handleDrop(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    setIsDragging(false);

    if (uploading) return;

    if (event.dataTransfer.files.length > 1) {
      setSelectedFile(null);
      setSuccess("");
      setError("Please select one document at a time.");
      return;
    }

    const file = event.dataTransfer.files[0];

    if (file) {
      validateFile(file);
    }
  }

  // Cancel selected document
  function handleCancel() {
    setSelectedFile(null);
    setError("");
    setSuccess("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  // Upload document
  async function handleUpload() {
    if (!selectedFile || uploading) return;

    setUploading(true);
    setError("");
    setSuccess("");

    try {
      const uploaded = await onUpload(selectedFile);

      if (!uploaded) {
        setError(
          "Unable to upload document. Please try again."
        );
        return;
      }

      setSuccess("Document uploaded successfully.");

      setSelectedFile(null);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    } catch {
      setError(
        "An error occurred while uploading the document."
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className={styles.container}>

      {/* Hidden native file input */}
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={handleFileChange}
        disabled={uploading}
        className={styles.hiddenInput}
        aria-label="Select supporting document"
      />

      {/* Upload area */}
      <div
        className={`${styles.uploadArea} ${
          isDragging ? styles.dragging : ""
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >

        {/* Upload icon */}
        <div className={styles.uploadIcon}>
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 16V4" />
            <path d="m7 9 5-5 5 5" />
            <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
          </svg>
        </div>

        <h3 className={styles.title}>
          Drag and drop your document here
        </h3>

        <p className={styles.description}>
          or select a file from your device
        </p>

        {/* Custom browse button */}
        <button
          type="button"
          className={styles.browseButton}
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>

          Browse files
        </button>

        <p className={styles.fileInfo}>
          PDF, JPG, JPEG or PNG · Maximum 5 MB
        </p>

      </div>

      {/* Selected document preview */}
      {selectedFile && (
        <div className={styles.selectedFile}>

          <div className={styles.fileIcon}>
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
          </div>

          <div className={styles.fileDetails}>
            <strong>{selectedFile.name}</strong>

            <span>
              {(selectedFile.size / 1024).toFixed(2)} KB
              {" · Ready to upload"}
            </span>
          </div>

          <button
            type="button"
            className={styles.removeButton}
            onClick={handleCancel}
            disabled={uploading}
            aria-label="Remove selected document"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>

        </div>
      )}

      {/* Validation error */}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {/* Upload success */}
      {success && (
        <p role="status" className={styles.success}>
          {success}
        </p>
      )}

      {/* Upload actions */}
      {selectedFile && (
        <div className={styles.actions}>

          <Button
            type="button"
            variant="secondary"
            onClick={handleCancel}
            disabled={uploading}
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={handleUpload}
            loading={uploading}
            disabled={uploading}
          >
            {uploading
              ? "Uploading..."
              : "Upload document"}
          </Button>

        </div>
      )}

    </div>
  );
}
