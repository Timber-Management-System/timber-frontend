
"use client";

import { useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/shared/components/ui/Button";

import {
  validateCompanyLicence,
  normalizeLicenceNumber,
} from "../schemas/licenceValidation";

import type {
  LicenceValidationResult,
} from "../schemas/licenceValidation";

import type {
  CompanyLicence,
  CompanyLicenceFormData,
} from "../types/companyLicence";

import styles from "./AddLicenceForm.module.css";

interface EditLicenceFormProps {
  licence: CompanyLicence;

  licences: CompanyLicence[];

  onSave: (
    id: string,
    data: CompanyLicenceFormData
  ) => Promise<boolean>;

  onCancel: () => void;

  saving: boolean;
}

export function EditLicenceForm({
  licence,
  licences,
  onSave,
  onCancel,
  saving,
}: EditLicenceFormProps) {

  // Load existing licence information
  const [form, setForm] =
    useState<CompanyLicenceFormData>({
      licenceNumber: licence.licenceNumber,
      licenceType: licence.licenceType,
      issuingAuthority: licence.issuingAuthority,
      issueDate: licence.issueDate,
      expiryDate: licence.expiryDate,
      remarks: licence.remarks ?? "",
    });

  // Individual field validation errors
  const [fieldErrors, setFieldErrors] =
    useState<LicenceValidationResult["errors"]>({});

  // General error
  const [error, setError] = useState("");

  // Available licence types
  const licenceTypes = Array.from(
    new Set([
      "Timber Business Licence",
      "Trade Licence",
      "Environmental Licence",
      "Other",
      licence.licenceType,
    ])
  );

  // Handle input changes
  function handleChange(
    field: keyof CompanyLicenceFormData,
    value: string
  ) {

    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    // Clear relevant validation errors
    setFieldErrors((previous) => {

      const updatedErrors = { ...previous };

      delete updatedErrors[field];

      if (field === "issueDate") {
        delete updatedErrors.expiryDate;
      }

      return updatedErrors;
    });

    setError("");
  }

  // Validate and update licence
  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    if (saving) return;

    setError("");

    // Validate form while excluding current licence
    const validation = validateCompanyLicence(
      form,
      licences,
      licence.id
    );

    setFieldErrors(validation.errors);

    if (!validation.isValid) {
      return;
    }

    // Prepare normalized form data
    const normalizedData: CompanyLicenceFormData = {
      ...form,

      licenceNumber: normalizeLicenceNumber(
        form.licenceNumber
      ),

      licenceType: form.licenceType.trim(),

      issuingAuthority:
        form.issuingAuthority.trim(),

      remarks: form.remarks.trim(),
    };

    // Update company licence
    try {

      const success = await onSave(
        licence.id,
        normalizedData
      );

      if (!success) {
        setError(
          "Unable to update the licence. Please try again."
        );
      }

    } catch {

      setError(
        "An error occurred while updating the licence."
      );

    }
  }

  return (
    <section
      className={styles.formCard}
      aria-labelledby="edit-licence-title"
    >

      {/* Form header */}
      <div className={styles.header}>

        <h2 id="edit-licence-title">
          Edit Company Licence
        </h2>

        <p>
          Update existing company licence information.
        </p>

      </div>

      <form onSubmit={handleSubmit} noValidate>

        <div className={styles.formGrid}>

          {/* Licence number */}
          <div className={styles.field}>

            <label htmlFor="edit-licence-number">
              Licence number *
            </label>

            <input
              id="edit-licence-number"
              type="text"
              value={form.licenceNumber}
              onChange={(event) =>
                handleChange(
                  "licenceNumber",
                  event.target.value
                )
              }
              className={
                fieldErrors.licenceNumber
                  ? styles.invalidInput
                  : undefined
              }
              aria-invalid={
                Boolean(fieldErrors.licenceNumber)
              }
              aria-describedby={
                fieldErrors.licenceNumber
                  ? "edit-licence-number-error"
                  : undefined
              }
              disabled={saving}
              required
            />

            {fieldErrors.licenceNumber && (
              <p
                id="edit-licence-number-error"
                role="alert"
                className={styles.fieldError}
              >
                {fieldErrors.licenceNumber}
              </p>
            )}

          </div>

          {/* Licence type */}
          <div className={styles.field}>

            <label htmlFor="edit-licence-type">
              Licence type *
            </label>

            <select
              id="edit-licence-type"
              value={form.licenceType}
              onChange={(event) =>
                handleChange(
                  "licenceType",
                  event.target.value
                )
              }
              className={
                fieldErrors.licenceType
                  ? styles.invalidInput
                  : undefined
              }
              aria-invalid={
                Boolean(fieldErrors.licenceType)
              }
              aria-describedby={
                fieldErrors.licenceType
                  ? "edit-licence-type-error"
                  : undefined
              }
              disabled={saving}
              required
            >

              {licenceTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}

            </select>

            {fieldErrors.licenceType && (
              <p
                id="edit-licence-type-error"
                role="alert"
                className={styles.fieldError}
              >
                {fieldErrors.licenceType}
              </p>
            )}

          </div>

          {/* Issuing authority */}
          <div
            className={`${styles.field} ${styles.fullWidth}`}
          >

            <label htmlFor="edit-authority">
              Issuing authority *
            </label>

            <input
              id="edit-authority"
              type="text"
              value={form.issuingAuthority}
              onChange={(event) =>
                handleChange(
                  "issuingAuthority",
                  event.target.value
                )
              }
              className={
                fieldErrors.issuingAuthority
                  ? styles.invalidInput
                  : undefined
              }
              aria-invalid={
                Boolean(fieldErrors.issuingAuthority)
              }
              aria-describedby={
                fieldErrors.issuingAuthority
                  ? "edit-authority-error"
                  : undefined
              }
              disabled={saving}
              required
            />

            {fieldErrors.issuingAuthority && (
              <p
                id="edit-authority-error"
                role="alert"
                className={styles.fieldError}
              >
                {fieldErrors.issuingAuthority}
              </p>
            )}

          </div>

          {/* Issue date */}
          <div className={styles.field}>

            <label htmlFor="edit-issue-date">
              Issue date *
            </label>

            <input
              id="edit-issue-date"
              type="date"
              value={form.issueDate}
              onChange={(event) =>
                handleChange(
                  "issueDate",
                  event.target.value
                )
              }
              className={
                fieldErrors.issueDate
                  ? styles.invalidInput
                  : undefined
              }
              aria-invalid={
                Boolean(fieldErrors.issueDate)
              }
              aria-describedby={
                fieldErrors.issueDate
                  ? "edit-issue-date-error"
                  : undefined
              }
              disabled={saving}
              required
            />

            {fieldErrors.issueDate && (
              <p
                id="edit-issue-date-error"
                role="alert"
                className={styles.fieldError}
              >
                {fieldErrors.issueDate}
              </p>
            )}

          </div>

          {/* Expiry date */}
          <div className={styles.field}>

            <label htmlFor="edit-expiry-date">
              Expiry date *
            </label>

            <input
              id="edit-expiry-date"
              type="date"
              value={form.expiryDate}
              min={form.issueDate || undefined}
              onChange={(event) =>
                handleChange(
                  "expiryDate",
                  event.target.value
                )
              }
              className={
                fieldErrors.expiryDate
                  ? styles.invalidInput
                  : undefined
              }
              aria-invalid={
                Boolean(fieldErrors.expiryDate)
              }
              aria-describedby={
                fieldErrors.expiryDate
                  ? "edit-expiry-date-error"
                  : undefined
              }
              disabled={saving}
              required
            />

            {fieldErrors.expiryDate && (
              <p
                id="edit-expiry-date-error"
                role="alert"
                className={styles.fieldError}
              >
                {fieldErrors.expiryDate}
              </p>
            )}

          </div>

          {/* Remarks */}
          <div
            className={`${styles.field} ${styles.fullWidth}`}
          >

            <label htmlFor="edit-remarks">
              Remarks
            </label>

            <textarea
              id="edit-remarks"
              rows={4}
              value={form.remarks}
              onChange={(event) =>
                handleChange(
                  "remarks",
                  event.target.value
                )
              }
              disabled={saving}
            />

          </div>

        </div>

        {/* General update error */}
        {error && (
          <p
            role="alert"
            className={styles.error}
          >
            {error}
          </p>
        )}

        {/* Form action buttons */}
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
            Save changes
          </Button>

        </div>

      </form>

    </section>
  );
}
