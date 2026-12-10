
"use client";

import { Button } from "@/shared/components/ui/Button";

import {
  useT,
} from "@/web-requirements/wr-08-multi-language";

import type {
  PermitStatusFilter,
} from "../types/fellingPermit";

import styles from "./FellingPermitPage.module.css";

interface PermitFiltersProps {
  search: string;
  statusFilter: PermitStatusFilter;

  onSearchChange: (value: string) => void;

  onStatusChange: (
    value: PermitStatusFilter
  ) => void;

  onReset: () => void;
}

export function PermitFilters({
  search,
  statusFilter,
  onSearchChange,
  onStatusChange,
  onReset,
}: PermitFiltersProps) {
  const t = useT();

  return (
    <div className={styles.filters}>
      <div className={styles.searchWrapper}>
        <svg
          className={styles.searchIcon}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>

        <input
          type="search"
          className={styles.search}
          placeholder={t("fr05.filters.placeholder")}
          aria-label={t("fr05.filters.search")}
          value={search}
          onChange={(event) =>
            onSearchChange(event.target.value)
          }
        />
      </div>

      <select
        className={styles.select}
        aria-label={t("fr05.filters.status")}
        value={statusFilter}
        onChange={(event) =>
          onStatusChange(
            event.target.value as PermitStatusFilter
          )
        }
      >
        <option value="all">
          {t("fr05.status.all")}
        </option>

        <option value="active">
          {t("fr05.status.active")}
        </option>

        <option value="expiring-soon">
          {t("fr05.status.expiring-soon")}
        </option>

        <option value="expired">
          {t("fr05.status.expired")}
        </option>
      </select>

      <Button
        type="button"
        variant="secondary"
        onClick={onReset}
      >
        {t("fr05.actions.reset")}
      </Button>
    </div>
  );
}
