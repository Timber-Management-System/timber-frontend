
"use client";

import { Button } from "@/shared/components/ui/Button";

import type {
  LicenceStatus,
} from "../types/companyLicence";

import styles from "./CompanyLicencePage.module.css";

type StatusFilter = "all" | LicenceStatus;

interface LicenceFiltersProps {
  search: string;

  statusFilter: StatusFilter;

  onSearchChange: (value: string) => void;

  onStatusChange: (value: StatusFilter) => void;

  onReset: () => void;
}

export function LicenceFilters({
  search,
  statusFilter,
  onSearchChange,
  onStatusChange,
  onReset,
}: LicenceFiltersProps) {

  return (
    <div className={styles.filters}>

      {/* Search licences */}
      <input
        type="search"
        aria-label="Search licences"
        placeholder="Search licences..."
        value={search}
        onChange={(event) =>
          onSearchChange(event.target.value)
        }
        className={styles.search}
      />

      {/* Filter licences by status */}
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
            onStatusChange(value);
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

      {/* Reset search and filters */}
      <Button
        type="button"
        variant="secondary"
        onClick={onReset}
      >
        Reset
      </Button>

    </div>
  );
}
