"use client";

import { useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Icon } from "@/shared/components/ui/Icon";

import {
  useT,
  useLocale,
} from "@/web-requirements/wr-08-multi-language";

import type {
  FellingPermit,
  FellingPermitFormData,
} from "../types/fellingPermit";

import {
  calculateTotalVolume,
  validateFellingPermit,
} from "../schemas/fellingPermitValidation";

import type {
  PermitValidationErrors,
} from "../schemas/fellingPermitValidation";

import styles from "./FellingPermitForm.module.css";

interface AddFellingPermitFormProps {
  permits: FellingPermit[];
  saving: boolean;
  initialPermit?: FellingPermit;
  apiError?: string | null;
  apiValidationErrors?: PermitValidationErrors;
  onClearApiErrors?: () => void;
  onSave: (
    data: FellingPermitFormData
  ) => Promise<boolean>;
  onCancel: () => void;
}

// Temporary site options.
// Replace with the shared Site API later.
const SITE_OPTIONS = [
  {
    id: "SITE-001",
    name: "Kurunegala Plantation",
    lots: ["LOT-001"],
  },
  {
    id: "SITE-002",
    name: "Ratnapura Plantation",
    lots: ["LOT-002"],
  },
  {
    id: "SITE-003",
    name: "Kegalle Timber Site",
    lots: ["LOT-003"],
  },
  {
    id: "SITE-004",
    name: "Matale Timber Site",
    lots: ["LOT-004"],
  },
];

// Temporary timber species options.
const SPECIES_OPTIONS = [
  "Teak",
  "Mahogany",
  "Rubber",
  "Jackwood",
  "Pine",
  "Eucalyptus",
];

const INITIAL_FORM: FellingPermitFormData = {
  permitNumber: "",
  siteId: "",
  siteName: "",
  lotId: "",
  species: [
    {
      speciesName: "",
      permittedVolume: 0,
    },
  ],
  issuingAuthority: "",
  issueDate: "",
  expiryDate: "",
  remarks: "",
};

export function AddFellingPermitForm({
  permits,
  saving,
  initialPermit,
  apiError,
  apiValidationErrors,
  onClearApiErrors,
  onSave,
  onCancel,
}: AddFellingPermitFormProps) {

  // WR-08 multilingual support
  const t = useT();
  const locale = useLocale();

  // Identify Add or Edit mode
  const isEditing = Boolean(initialPermit);

  // Initialize form values
  const [formData, setFormData] =
    useState<FellingPermitFormData>(() => {
      if (initialPermit) {
        return {
          permitNumber:
            initialPermit.permitNumber,

          siteId:
            initialPermit.siteId,

          siteName:
            initialPermit.siteName,

          lotId:
            initialPermit.lotId ?? "",

          species:
            initialPermit.species.map(
              (item) => ({ ...item })
            ),

          issuingAuthority:
            initialPermit.issuingAuthority,

          issueDate:
            initialPermit.issueDate,

          expiryDate:
            initialPermit.expiryDate,

          remarks:
            initialPermit.remarks ?? "",
        };
      }

      return {
        ...INITIAL_FORM,
        species: INITIAL_FORM.species.map(
          (item) => ({ ...item })
        ),
      };
    });

  const [localErrors, setErrors] =
    useState<PermitValidationErrors>({});

  const [submitError, setSubmitError] =
    useState("");

  const errors: PermitValidationErrors = {
    ...localErrors,
    ...apiValidationErrors,
  };

  const displayedSubmitError = apiError || submitError;

  const selectedSite = SITE_OPTIONS.find(
    (site) => site.id === formData.siteId
  );

  const totalVolume = calculateTotalVolume(
    formData.species
  );

  // Format volume using the active language
  const formattedTotalVolume =
    new Intl.NumberFormat(`${locale}-LK`, {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    }).format(
      Number.isFinite(totalVolume)
        ? totalVolume
        : 0
    );

  // Update a normal form field
  function updateField<
    K extends keyof FellingPermitFormData
  >(
    field: K,
    value: FellingPermitFormData[K]
  ) {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setSubmitError("");
    onClearApiErrors?.();
  }

  // Update site and reset selected lot
  function handleSiteChange(siteId: string) {
    const site = SITE_OPTIONS.find(
      (item) => item.id === siteId
    );

    setFormData((previous) => ({
      ...previous,
      siteId,
      siteName: site?.name ?? "",
      lotId: "",
    }));

    setErrors((previous) => ({
      ...previous,
      siteId: undefined,
      siteName: undefined,
      lotId: undefined,
    }));

    setSubmitError("");
    onClearApiErrors?.();
  }

  // Update a species name
  function updateSpeciesName(
    index: number,
    speciesName: string
  ) {
    const updatedSpecies =
      formData.species.map((item, i) =>
        i === index
          ? { ...item, speciesName }
          : item
      );

    updateField("species", updatedSpecies);
  }

  // Update a species volume
  function updateSpeciesVolume(
    index: number,
    value: string
  ) {
    const permittedVolume =
      value === "" ? 0 : Number(value);

    const updatedSpecies =
      formData.species.map((item, i) =>
        i === index
          ? { ...item, permittedVolume }
          : item
      );

    updateField("species", updatedSpecies);
  }

  // Add another species row
  function addSpecies() {
    updateField("species", [
      ...formData.species,
      {
        speciesName: "",
        permittedVolume: 0,
      },
    ]);
  }

  // Remove a species row
  function removeSpecies(index: number) {
    if (formData.species.length <= 1) {
      return;
    }

    updateField(
      "species",
      formData.species.filter(
        (_, i) => i !== index
      )
    );
  }

  // Validate and save permit
  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving) {
      return;
    }

    setSubmitError("");
    onClearApiErrors?.();

    const validation =
      validateFellingPermit(
        formData,
        permits,
        initialPermit?.id
      );

    setErrors(validation.errors);

    if (!validation.isValid) {
      return;
    }

    try {
      const success = await onSave(formData);

      if (!success) {
        setSubmitError(
          isEditing
            ? "fr05.form.updateError"
            : "fr05.form.saveError"
        );
      }
    } catch {
      setSubmitError(
        "fr05.form.unexpectedError"
      );
    }
  }

  return (
    <section className={styles.formCard}>

      {/* Form header */}
      <header className={styles.formHeader}>
        <h1>
          {t(
            isEditing
              ? "fr05.form.editTitle"
              : "fr05.form.addTitle"
          )}
        </h1>

        <p>
          {t(
            isEditing
              ? "fr05.form.editDescription"
              : "fr05.form.addDescription"
          )}
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        noValidate
      >
        <fieldset
          className={styles.fieldset}
          disabled={saving}
        >

          {/* Permit information */}
          <h2 className={styles.sectionTitle}>
            {t("fr05.form.permitInformation")}
          </h2>

          <div className={styles.formGrid}>

            {/* Permit number */}
            <div className={styles.field}>
              <label htmlFor="permitNumber">
                {t("fr05.form.permitNumber")} *
              </label>

              <input
                id="permitNumber"
                type="text"
                required
                placeholder={t(
                  "fr05.form.permitNumberPlaceholder"
                )}
                value={formData.permitNumber}
                aria-invalid={
                  Boolean(errors.permitNumber)
                }
                onChange={(event) =>
                  updateField(
                    "permitNumber",
                    event.target.value
                  )
                }
              />

              {errors.permitNumber && (
                <span
                  className={styles.fieldError}
                  role="alert"
                >
                  {t(errors.permitNumber)}
                </span>
              )}
            </div>

            {/* Issuing authority */}
            <div className={styles.field}>
              <label htmlFor="issuingAuthority">
                {t("fr05.form.issuingAuthority")} *
              </label>

              <input
                id="issuingAuthority"
                type="text"
                required
                placeholder={t(
                  "fr05.form.authorityPlaceholder"
                )}
                value={
                  formData.issuingAuthority
                }
                aria-invalid={
                  Boolean(errors.issuingAuthority)
                }
                onChange={(event) =>
                  updateField(
                    "issuingAuthority",
                    event.target.value
                  )
                }
              />

              {errors.issuingAuthority && (
                <span
                  className={styles.fieldError}
                  role="alert"
                >
                  {t(errors.issuingAuthority)}
                </span>
              )}
            </div>

            {/* Site */}
            <div className={styles.field}>
              <label htmlFor="siteId">
                {t("fr05.form.site")} *
              </label>

              <select
                id="siteId"
                required
                value={formData.siteId}
                aria-invalid={
                  Boolean(
                    errors.siteId ||
                    errors.siteName
                  )
                }
                onChange={(event) =>
                  handleSiteChange(
                    event.target.value
                  )
                }
              >
                <option value="">
                  {t("fr05.form.selectSite")}
                </option>

                {SITE_OPTIONS.map((site) => (
                  <option
                    key={site.id}
                    value={site.id}
                  >
                    {site.name}
                  </option>
                ))}
              </select>

              {(errors.siteId ||
                errors.siteName) && (
                <span
                  className={styles.fieldError}
                  role="alert"
                >
                  {t(errors.siteId || errors.siteName || "")}
                </span>
              )}
            </div>

            {/* Lot */}
            <div className={styles.field}>
              <label htmlFor="lotId">
                {t("fr05.form.lot")}
              </label>

              <select
                id="lotId"
                value={formData.lotId}
                disabled={!selectedSite}
                onChange={(event) =>
                  updateField(
                    "lotId",
                    event.target.value
                  )
                }
              >
                <option value="">
                  {t("fr05.form.selectLot")}
                </option>

                {selectedSite?.lots.map(
                  (lot) => (
                    <option
                      key={lot}
                      value={lot}
                    >
                      {lot}
                    </option>
                  )
                )}
              </select>
            </div>

            {/* Issue date */}
            <div className={styles.field}>
              <label htmlFor="issueDate">
                {t("fr05.form.issueDate")} *
              </label>

              <input
                id="issueDate"
                type="date"
                required
                value={formData.issueDate}
                aria-invalid={
                  Boolean(errors.issueDate)
                }
                onChange={(event) =>
                  updateField(
                    "issueDate",
                    event.target.value
                  )
                }
              />

              {errors.issueDate && (
                <span
                  className={styles.fieldError}
                  role="alert"
                >
                  {t(errors.issueDate)}
                </span>
              )}
            </div>

            {/* Expiry date */}
            <div className={styles.field}>
              <label htmlFor="expiryDate">
                {t("fr05.form.expiryDate")} *
              </label>

              <input
                id="expiryDate"
                type="date"
                required
                min={
                  formData.issueDate ||
                  undefined
                }
                value={formData.expiryDate}
                aria-invalid={
                  Boolean(errors.expiryDate)
                }
                onChange={(event) =>
                  updateField(
                    "expiryDate",
                    event.target.value
                  )
                }
              />

              {errors.expiryDate && (
                <span
                  className={styles.fieldError}
                  role="alert"
                >
                  {t(errors.expiryDate)}
                </span>
              )}
            </div>
          </div>

          {/* Species and volume section */}
          <section
            className={styles.speciesSection}
          >
            <h2 className={styles.sectionTitle}>
              {t("fr05.form.speciesTitle")}
            </h2>

            <p className={styles.sectionDescription}>
              {t("fr05.form.speciesDescription")}
            </p>

            {formData.species.map(
              (item, index) => (
                <div
                  className={styles.speciesRow}
                  key={index}
                >

                  {/* Species selection */}
                  <div className={styles.field}>
                    <label
                      htmlFor={`species-${index}`}
                    >
                      {t("fr05.form.species")} *
                    </label>

                    <select
                      id={`species-${index}`}
                      required
                      value={item.speciesName}
                      aria-invalid={
                        Boolean(errors.species)
                      }
                      onChange={(event) =>
                        updateSpeciesName(
                          index,
                          event.target.value
                        )
                      }
                    >
                      <option value="">
                        {t(
                          "fr05.form.selectSpecies"
                        )}
                      </option>

                      {SPECIES_OPTIONS.map(
                        (species) => (
                          <option
                            key={species}
                            value={species}
                            disabled={
                              formData.species.some(
                                (other, i) =>
                                  i !== index &&
                                  other.speciesName ===
                                    species
                              )
                            }
                          >
                            {species}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  {/* Species volume */}
                  <div className={styles.field}>
                    <label
                      htmlFor={`volume-${index}`}
                    >
                      {t(
                        "fr05.form.permittedVolume"
                      )} *
                    </label>

                    <input
                      id={`volume-${index}`}
                      type="number"
                      required
                      min="0.001"
                      step="0.001"
                      placeholder="0.000"
                      value={
                        item.permittedVolume || ""
                      }
                      aria-invalid={
                        Boolean(errors.species)
                      }
                      onChange={(event) =>
                        updateSpeciesVolume(
                          index,
                          event.target.value
                        )
                      }
                    />
                  </div>

                  {/* Remove species */}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={
                      formData.species.length <= 1
                    }
                    onClick={() =>
                      removeSpecies(index)
                    }
                    aria-label={
                      `${t("fr05.actions.remove")} — ${t("fr05.form.species")} ${index + 1}`
                    }
                  >
                    {t("fr05.actions.remove")}
                  </Button>
                </div>
              )
            )}

            {/* Species validation error */}
            {errors.species && (
              <p
                className={styles.fieldError}
                role="alert"
              >
                {t(errors.species)}
              </p>
            )}

            {/* Add species */}
            <Button
              type="button"
              variant="secondary"
              leftIcon={<Icon name="plus" />}
              onClick={addSpecies}
            >
              {t("fr05.actions.addSpecies")}
            </Button>

            {/* Automatic total volume */}
            <div className={styles.totalVolume}>
              <span>
                {t("fr05.form.totalVolume")}
              </span>

              <strong>
                {formattedTotalVolume} m³
              </strong>
            </div>
          </section>

          {/* Remarks */}
          <div className={styles.remarksSection}>
            <div className={styles.field}>
              <label htmlFor="remarks">
                {t("fr05.form.remarks")}
              </label>

              <textarea
                id="remarks"
                rows={4}
                placeholder={t(
                  "fr05.form.remarksPlaceholder"
                )}
                value={formData.remarks}
                onChange={(event) =>
                  updateField(
                    "remarks",
                    event.target.value
                  )
                }
              />
            </div>
          </div>
        </fieldset>

        {/* Submission error */}
        {displayedSubmitError && (
          <div
            className={styles.submitError}
            role="alert"
          >
            {t(displayedSubmitError)}
          </div>
        )}

        {/* Form actions */}
        <footer className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={onCancel}
          >
            {t("fr05.actions.cancel")}
          </Button>

          <Button
            type="submit"
            disabled={saving}
          >
            {saving
              ? t("fr05.actions.saving")
              : isEditing
                ? t("fr05.actions.saveChanges")
                : t("fr05.actions.save")}
          </Button>
        </footer>
      </form>
    </section>
  );
}
