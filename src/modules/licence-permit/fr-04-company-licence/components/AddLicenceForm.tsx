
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

interface AddLicenceFormProps {
  licences: CompanyLicence[];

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
  licences,
  onSave,
  onCancel,
  saving,
}: AddLicenceFormProps) {

  // Form state
  const [form, setForm] =
    useState<CompanyLicenceFormData>(initialForm);

  // Individual field errors
  const [fieldErrors, setFieldErrors] =
    useState<LicenceValidationResult["errors"]>({});

  // General save error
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

    // Clear the relevant validation error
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

  // Validate and submit the form
  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    if (saving) return;

    setError("");

    // Validate all form fields
    const validation = validateCompanyLicence(
      form,
      licences
    );

    setFieldErrors(validation.errors);

    // Stop submission if validation fails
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

    // Save company licence
    try {

      const success = await onSave(normalizedData);

      if (!success) {

        setError(
          "Unable to save the licence. Please try again."
        );

      }

    } catch {

      setError(
        "An error occurred while saving the licence."
      );

    }
  }

  return (
    <section
      className={styles.formCard}
      aria-labelledby="add-licence-title"
    >

      {/* Form header */}
      <div className={styles.header}>

        <h2 id="add-licence-title">
          Add Company Licence
        </h2>

        <p>
          Enter the details of the new company licence.
        </p>

      </div>

      <form onSubmit={handleSubmit} noValidate>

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
                  ? "licenceNumber-error"
                  : undefined
              }
              disabled={saving}
              required
            />

            {fieldErrors.licenceNumber && (

              <p
                id="licenceNumber-error"
                role="alert"
                className={styles.fieldError}
              >
                {fieldErrors.licenceNumber}
              </p>

            )}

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
                  ? "licenceType-error"
                  : undefined
              }
              disabled={saving}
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

            {fieldErrors.licenceType && (

              <p
                id="licenceType-error"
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
                  ? "issuingAuthority-error"
                  : undefined
              }
              disabled={saving}
              required
            />

            {fieldErrors.issuingAuthority && (

              <p
                id="issuingAuthority-error"
                role="alert"
                className={styles.fieldError}
              >
                {fieldErrors.issuingAuthority}
              </p>

            )}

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
                  ? "issueDate-error"
                  : undefined
              }
              disabled={saving}
              required
            />

            {fieldErrors.issueDate && (

              <p
                id="issueDate-error"
                role="alert"
                className={styles.fieldError}
              >
                {fieldErrors.issueDate}
              </p>

            )}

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
                  ? "expiryDate-error"
                  : undefined
              }
              disabled={saving}
              required
            />

            {fieldErrors.expiryDate && (

              <p
                id="expiryDate-error"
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
              disabled={saving}
            />

          </div>

        </div>

        {/* General save error */}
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
            Save licence
          </Button>

        </div>

      </form>

    </section>
  );
}
