"use client";

import { useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/shared/components/ui/Button";

import type {
  CompanyLicenceFormData,
} from "../types/companyLicence";

import styles from "./AddLicenceForm.module.css";

interface AddLicenceFormProps {
  onSave: (
    data: CompanyLicenceFormData
  ) => Promise<boolean>;

  onCancel: () => void;

  saving: boolean;
}

const initialForm: CompanyLicenceFormData = {
  licenceNumber: "",
  licenceType: "",
  issuingAuthority: "",
  issueDate: "",
  expiryDate: "",
  remarks: "",
};

export function AddLicenceForm({
  onSave,
  onCancel,
  saving,
}: AddLicenceFormProps) {
  const [form, setForm] =
    useState<CompanyLicenceFormData>(initialForm);

  const [error, setError] = useState("");

  // Update individual form fields
  function handleChange(
    field: keyof CompanyLicenceFormData,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError("");
  }

  // Validate and submit the form
  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving) return;

    if (
      !form.licenceNumber.trim() ||
      !form.licenceType ||
      !form.issuingAuthority.trim() ||
      !form.issueDate ||
      !form.expiryDate
    ) {
      setError("Please complete all required fields.");
      return;
    }

    if (form.expiryDate < form.issueDate) {
      setError(
        "Expiry date cannot be before the issue date."
      );
      return;
    }

    const success = await onSave({
      ...form,
      licenceNumber: form.licenceNumber.trim(),
      issuingAuthority: form.issuingAuthority.trim(),
      remarks: form.remarks.trim(),
    });

    if (!success) {
      setError("Unable to save the licence. Please try again.");
    }
  }

  return (
    <section
      className={styles.formCard}
      aria-labelledby="add-licence-title"
    >
      <div className={styles.header}>
        <h2 id="add-licence-title">
          Add Company Licence
        </h2>

        <p>
          Enter the details of the new company licence.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid}>

          {/* Licence number */}
          <div className={styles.field}>
            <label htmlFor="licenceNumber">
              Licence number *
            </label>

            <input
              id="licenceNumber"
              type="text"
              placeholder="LIC-2026-005"
              value={form.licenceNumber}
              onChange={(event) =>
                handleChange(
                  "licenceNumber",
                  event.target.value
                )
              }
              required
            />
          </div>

          {/* Licence type */}
          <div className={styles.field}>
            <label htmlFor="licenceType">
              Licence type *
            </label>

            <select
              id="licenceType"
              value={form.licenceType}
              onChange={(event) =>
                handleChange(
                  "licenceType",
                  event.target.value
                )
              }
              required
            >
              <option value="">
                Select licence type
              </option>

              <option value="Timber Business Licence">
                Timber Business Licence
              </option>

              <option value="Trade Licence">
                Trade Licence
              </option>

              <option value="Environmental Licence">
                Environmental Licence
              </option>

              <option value="Other">
                Other
              </option>
            </select>
          </div>

          {/* Issuing authority */}
          <div
            className={`${styles.field} ${styles.fullWidth}`}
          >
            <label htmlFor="issuingAuthority">
              Issuing authority *
            </label>

            <input
              id="issuingAuthority"
              type="text"
              placeholder="Enter issuing authority"
              value={form.issuingAuthority}
              onChange={(event) =>
                handleChange(
                  "issuingAuthority",
                  event.target.value
                )
              }
              required
            />
          </div>

          {/* Issue date */}
          <div className={styles.field}>
            <label htmlFor="issueDate">
              Issue date *
            </label>

            <input
              id="issueDate"
              type="date"
              value={form.issueDate}
              onChange={(event) =>
                handleChange(
                  "issueDate",
                  event.target.value
                )
              }
              required
            />
          </div>

          {/* Expiry date */}
          <div className={styles.field}>
            <label htmlFor="expiryDate">
              Expiry date *
            </label>

            <input
              id="expiryDate"
              type="date"
              min={form.issueDate || undefined}
              value={form.expiryDate}
              onChange={(event) =>
                handleChange(
                  "expiryDate",
                  event.target.value
                )
              }
              required
            />
          </div>

          {/* Remarks */}
          <div
            className={`${styles.field} ${styles.fullWidth}`}
          >
            <label htmlFor="remarks">
              Remarks
            </label>

            <textarea
              id="remarks"
              rows={4}
              placeholder="Enter additional information..."
              value={form.remarks}
              onChange={(event) =>
                handleChange(
                  "remarks",
                  event.target.value
                )
              }
            />
          </div>
        </div>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}

        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            loading={saving}
            disabled={saving}
          >
            Save licence
          </Button>
        </div>
      </form>
    </section>
  );
}