
"use client";

import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Icon } from "@/shared/components/ui/Icon";

import { useT } from "@/web-requirements/wr-08-multi-language";

import { useFellingPermits } from "../hooks/useFellingPermits";

import type {
  FellingPermitFormData,
} from "../types/fellingPermit";

import { PermitSummaryCards } from "./PermitSummaryCards";
import { PermitFilters } from "./PermitFilters";
import { PermitTable } from "./PermitTable";
import { AddFellingPermitForm } from "./AddFellingPermitForm";
import { EditFellingPermitForm } from "./EditFellingPermitForm";
import { ViewFellingPermitDetails } from "./ViewFellingPermitDetails";

import styles from "./FellingPermitPage.module.css";

export function FellingPermitPage() {
  const t = useT();

  const {
    permits,
    filteredPermits,
    summary,

    loading,
    error,
    actionError,
    validationErrors,

    saving,
    uploading,

    search,
    setSearch,

    statusFilter,
    setStatusFilter,

    resetFilters,
    loadPermits,

    addPermit,
    editPermit,
    uploadDocument,

    clearError,
    clearActionErrors,
  } = useFellingPermits();

  const [showAddForm, setShowAddForm] =
    useState(false);

  const [showEditForm, setShowEditForm] =
    useState(false);

  const [selectedPermitId, setSelectedPermitId] =
    useState<string | null>(null);

  const selectedPermit = permits.find(
    (permit) => permit.id === selectedPermitId
  );

  // Open Add Permit form
  function handleAddPermit() {
    clearError();

    setSelectedPermitId(null);
    setShowEditForm(false);
    setShowAddForm(true);
  }

  // Open permit details
  function handleViewPermit(id: string) {
    clearError();

    setShowAddForm(false);
    setShowEditForm(false);
    setSelectedPermitId(id);
  }

  // Open Edit Permit form
  function handleEditPermit() {
    if (uploading || saving) return;

    clearError();

    setShowEditForm(true);
  }

  // Return to records page
  function handleBack() {
    if (uploading || saving) return;

    clearError();

    setShowAddForm(false);
    setShowEditForm(false);
    setSelectedPermitId(null);
  }

  // Cancel editing
  function handleCancelEdit() {
    if (saving) return;

    clearError();

    setShowEditForm(false);
  }

  // Create permit
  async function handleSavePermit(
    data: FellingPermitFormData
  ): Promise<boolean> {
    const success = await addPermit(data);

    if (success) {
      clearActionErrors();
      resetFilters();

      setShowAddForm(false);
    }

    return success;
  }

  // Update permit
  async function handleUpdatePermit(
    data: FellingPermitFormData
  ): Promise<boolean> {
    if (!selectedPermitId) {
      return false;
    }

    const success = await editPermit(
      selectedPermitId,
      data
    );

    if (success) {
      clearActionErrors();

      setShowEditForm(false);
    }

    return success;
  }

  // Upload supporting document
  async function handleUploadDocument(
    file: File
  ): Promise<boolean> {
    if (!selectedPermitId) {
      return false;
    }

    return uploadDocument(
      selectedPermitId,
      file
    );
  }

  // Add Permit screen
  if (showAddForm) {
    return (
      <main className={styles.container}>
        <AddFellingPermitForm
          permits={permits}
          saving={saving}
          apiError={actionError}
          apiValidationErrors={validationErrors}
          onClearApiErrors={clearActionErrors}
          onSave={handleSavePermit}
          onCancel={handleBack}
        />
      </main>
    );
  }

  // Edit Permit screen
  if (showEditForm && selectedPermit) {
    return (
      <main className={styles.container}>
        <EditFellingPermitForm
          key={selectedPermit.id}
          permit={selectedPermit}
          permits={permits}
          saving={saving}
          apiError={actionError}
          apiValidationErrors={validationErrors}
          onClearApiErrors={clearActionErrors}
          onSave={handleUpdatePermit}
          onCancel={handleCancelEdit}
        />
      </main>
    );
  }

  // View Permit Details screen
  if (selectedPermit) {
    return (
      <main className={styles.container}>
        <ViewFellingPermitDetails
          key={selectedPermit.id}
          permit={selectedPermit}
          uploading={uploading}
          uploadError={actionError}
          onClearUploadError={clearActionErrors}
          onBack={handleBack}
          onEdit={handleEditPermit}
          onUploadDocument={
            handleUploadDocument
          }
        />
      </main>
    );
  }

  // Felling Permit Records screen
  return (
    <main className={styles.container}>

      {/* Page header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {t("fr05.title")}
          </h1>

          <p className={styles.description}>
            {t("fr05.description")}
          </p>
        </div>

        <Button
          type="button"
          leftIcon={<Icon name="plus" />}
          onClick={handleAddPermit}
          disabled={loading || Boolean(error)}
        >
          {t("fr05.actions.add")}
        </Button>
      </header>

      {/* Summary cards */}
      {!loading && !error && (
        <PermitSummaryCards
          summary={summary}
        />
      )}

      {/* Permit records */}
      <section className={styles.records}>
        <h2>
          {t("fr05.records")}
        </h2>

        {/* Search and filters */}
        <PermitFilters
          search={search}
          statusFilter={statusFilter}
          onSearchChange={setSearch}
          onStatusChange={setStatusFilter}
          onReset={resetFilters}
        />

        {/* Loading state */}
        {loading ? (
          <div
            className={styles.loadingState}
            role="status"
          >
            <span
              className={styles.spinner}
              aria-hidden="true"
            />

            <p>
              {t("fr05.messages.loading")}
            </p>
          </div>

        ) : error ? (

          /* Error state */
          <div
            className={styles.errorState}
            role="alert"
          >
            <h3>
              {t("fr05.messages.loadError")}
            </h3>

            <p>
              {t(
                "fr05.messages.loadErrorDescription"
              )}
            </p>

            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                void loadPermits();
              }}
            >
              {t("fr05.actions.retry")}
            </Button>
          </div>

        ) : (

          /* Records table */
          <>
            <PermitTable
              permits={filteredPermits}
              onView={handleViewPermit}
            />

            <p
              className={styles.recordCount}
              aria-live="polite"
            >
              {t("fr05.table.showing", {
                count: filteredPermits.length,
                total: permits.length,
              })}
            </p>
          </>
        )}
      </section>
    </main>
  );
}
