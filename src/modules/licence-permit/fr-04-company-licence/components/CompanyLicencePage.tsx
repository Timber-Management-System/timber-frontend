
"use client";

import { useState } from "react";

import { useCompanyLicences } from "../hooks/useCompanyLicences";

import { Button } from "@/shared/components/ui/Button";
import { Icon } from "@/shared/components/ui/Icon";

import { AddLicenceForm } from "./AddLicenceForm";
import { ViewLicenceDetails } from "./ViewLicenceDetails";
import { EditLicenceForm } from "./EditLicenceForm";
import { LicenceSummaryCards } from "./LicenceSummaryCards";
import { LicenceFilters } from "./LicenceFilters";
import { LicenceTable } from "./LicenceTable";

import type {
  CompanyLicenceFormData,
} from "../types/companyLicence";

import styles from "./CompanyLicencePage.module.css";

export function CompanyLicencePage() {

  // Page states
  const [showAddForm, setShowAddForm] =
    useState(false);

  const [selectedLicenceId, setSelectedLicenceId] =
    useState<string | null>(null);

  const [showEditForm, setShowEditForm] =
    useState(false);

  // Company licence hook
  const {
    licences,
    filteredLicences,
    summary,
    loading,
    error,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    resetFilters,
    addLicence,
    editLicence,
    uploadDocument,
    uploading,
    saving,
  } = useCompanyLicences();

  // Find selected licence
  const selectedLicence = licences.find(
    (licence) => licence.id === selectedLicenceId
  );

  // Open licence details
  function handleViewLicence(id: string) {
    setShowEditForm(false);
    setSelectedLicenceId(id);
  }

  // Save new company licence
  async function handleAddLicence(
    data: CompanyLicenceFormData
  ): Promise<boolean> {

    const success = await addLicence(data);

    if (success) {
      resetFilters();
      setShowAddForm(false);
    }

    return success;
  }

  // Update existing company licence
  async function handleEditLicence(
    id: string,
    data: CompanyLicenceFormData
  ): Promise<boolean> {

    const success = await editLicence(id, data);

    if (success) {
      setShowEditForm(false);
    }

    return success;
  }

  // Upload supporting document
  async function handleUploadDocument(
    file: File
  ): Promise<boolean> {

    if (!selectedLicenceId || uploading) {
      return false;
    }

    return await uploadDocument(
      selectedLicenceId,
      file
    );
  }

  // Display Add Licence Form
  if (showAddForm) {
    return (
      <div className={styles.container}>

        <AddLicenceForm
          licences={licences}
          onSave={handleAddLicence}
          onCancel={() => setShowAddForm(false)}
          saving={saving}
        />

      </div>
    );
  }

  // Display Edit Licence Form
  if (selectedLicence && showEditForm) {
    return (
      <div className={styles.container}>

        <EditLicenceForm
          key={selectedLicence.id}
          licence={selectedLicence}
          licences={licences}
          onSave={handleEditLicence}
          onCancel={() => setShowEditForm(false)}
          saving={saving}
        />

      </div>
    );
  }

  // Display View Licence Details
  if (selectedLicence) {
    return (
      <div className={styles.container}>

        <ViewLicenceDetails
          key={selectedLicence.id}
          licence={selectedLicence}
          onBack={() => {
            setShowEditForm(false);
            setSelectedLicenceId(null);
          }}
          onEdit={() => setShowEditForm(true)}
          onUploadDocument={handleUploadDocument}
          uploading={uploading}
        />

      </div>
    );
  }

  // Company Licence Records Page
  return (
    <div className={styles.container}>

      {/* Page header */}
      <header className={styles.header}>

        <div>
          <h1 className={styles.title}>
            Company licences
          </h1>

          <p className={styles.description}>
            Manage company licence records and validity.
          </p>
        </div>

        <Button
          type="button"
          leftIcon={<Icon name="plus" />}
          onClick={() => setShowAddForm(true)}
        >
          Add licence
        </Button>

      </header>

      {/* Summary cards component */}
      <LicenceSummaryCards
        summary={summary}
      />

      {/* Licence records */}
      <section className={styles.records}>

        <h2>Licence records</h2>

        {/* Search and filters component */}
        <LicenceFilters
          search={search}
          statusFilter={statusFilter}
          onSearchChange={setSearch}
          onStatusChange={setStatusFilter}
          onReset={resetFilters}
        />

        {/* Loading and error states */}
        {loading ? (

          <p>Loading licence records...</p>

        ) : error === "LOAD_LICENCES_FAILED" ? (

          <p
            role="alert"
            className={styles.expiredText}
          >
            Unable to load licence records.
          </p>

        ) : (

          /* Licence table component */
          <LicenceTable
            licences={filteredLicences}
            onView={handleViewLicence}
          />

        )}

        {/* Record count */}
        <p className={styles.recordCount}>
          Showing {filteredLicences.length} of{" "}
          {summary.total} records
        </p>

      </section>

    </div>
  );
}
