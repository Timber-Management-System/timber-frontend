
"use client";

import { useState } from "react";

import { useCompanyLicences } from "../hooks/useCompanyLicences";

import { Button } from "@/shared/components/ui/Button";
import { Icon } from "@/shared/components/ui/Icon";

import { AddLicenceForm } from "./AddLicenceForm";

import type {
  CompanyLicenceFormData,
} from "../types/companyLicence";

import styles from "./CompanyLicencePage.module.css";

export function CompanyLicencePage() {

  const [showAddForm, setShowAddForm] = useState(false);

  const {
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
    saving,
  } = useCompanyLicences();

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

  // Display Add Licence Form
  if (showAddForm) {
    return (
      <div className={styles.container}>
        <AddLicenceForm
          onSave={handleAddLicence}
          onCancel={() => setShowAddForm(false)}
          saving={saving}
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

      {/* Summary cards */}
      <section className={styles.summaryGrid}>

        <div className={styles.card}>
          <p>Total licences</p>
          <h2>{summary.total}</h2>
        </div>

        <div className={styles.card}>
          <p>Active licences</p>
          <h2 className={styles.activeText}>
            {summary.active}
          </h2>
        </div>

        <div className={styles.card}>
          <p>Expiring soon</p>
          <h2 className={styles.warningText}>
            {summary.expiringSoon}
          </h2>
        </div>

        <div className={styles.card}>
          <p>Expired licences</p>
          <h2 className={styles.expiredText}>
            {summary.expired}
          </h2>
        </div>

      </section>

      {/* Licence records */}
      <section className={styles.records}>

        <h2>Licence records</h2>

        {/* Search and filters */}
        <div className={styles.filters}>

          <input
            type="search"
            aria-label="Search licences"
            placeholder="Search licences..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className={styles.search}
          />

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => {
              const value = event.target.value;

              if (
                value === "all" ||
                value === "active" ||
                value === "expiring-soon" ||
                value === "expired"
              ) {
                setStatusFilter(value);
              }
            }}
            className={styles.select}
          >
            <option value="all">
              All statuses
            </option>

            <option value="active">
              Active
            </option>

            <option value="expiring-soon">
              Expiring soon
            </option>

            <option value="expired">
              Expired
            </option>
          </select>

          <Button
            type="button"
            variant="secondary"
            onClick={resetFilters}
          >
            Reset
          </Button>

        </div>

        {/* Loading and error states */}
        {loading ? (
          <p>Loading licence records...</p>
        ) : error ? (
          <p
            role="alert"
            className={styles.expiredText}
          >
            Unable to load licence records.
          </p>
        ) : (

          <div className={styles.tableWrapper}>

            <table className={styles.table}>

              <thead>
                <tr>
                  <th>Licence number</th>
                  <th>Licence type</th>
                  <th>Issuing authority</th>
                  <th>Issue date</th>
                  <th>Expiry date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>

                {filteredLicences.map((licence) => (
                  <tr key={licence.id}>

                    <td>{licence.licenceNumber}</td>

                    <td>{licence.licenceType}</td>

                    <td>{licence.issuingAuthority}</td>

                    <td>{licence.issueDate}</td>

                    <td>{licence.expiryDate}</td>

                    <td>
                      <span
                        className={`${styles.badge} ${
                          licence.status === "active"
                            ? styles.active
                            : licence.status === "expired"
                              ? styles.expired
                              : styles.expiring
                        }`}
                      >
                        {licence.status === "active"
                          ? "Active"
                          : licence.status === "expired"
                            ? "Expired"
                            : "Expiring soon"}
                      </span>
                    </td>

                  </tr>
                ))}

                {filteredLicences.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      No licence records found.
                    </td>
                  </tr>
                )}

              </tbody>

            </table>

          </div>
        )}

        <p className={styles.recordCount}>
          Showing {filteredLicences.length} of{" "}
          {summary.total} records
        </p>

      </section>
    </div>
  );
}
