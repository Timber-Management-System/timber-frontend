"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getCompanyLicences,
  createCompanyLicence,
  updateCompanyLicence,
} from "../api/companyLicenceApi";

import type {
  CompanyLicence,
  CompanyLicenceFormData,
  LicenceStatus,
  LicenceSummary,
} from "../types/companyLicence";

type StatusFilter = "all" | LicenceStatus;

export function useCompanyLicences() {
  const [licences, setLicences] = useState<CompanyLicence[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all");

  const [saving, setSaving] = useState(false);

  // Load company licence records
  const loadLicences = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await getCompanyLicences();

      setLicences(data);
    } catch {
      setError("LOAD_LICENCES_FAILED");
    } finally {
      setLoading(false);
    }
  }, []);

  // Load records when the component opens
 useEffect(() => {
  let cancelled = false;

  getCompanyLicences()
    .then((data) => {
      if (!cancelled) {
        setLicences(data);
        setError(null);
      }
    })
    .catch(() => {
      if (!cancelled) {
        setError("LOAD_LICENCES_FAILED");
      }
    })
    .finally(() => {
      if (!cancelled) {
        setLoading(false);
      }
    });

  return () => {
    cancelled = true;
  };
}, []);

  // Search and filter licence records
  const filteredLicences = useMemo(() => {
    const query = search.trim().toLowerCase();

    return licences.filter((licence) => {
      const matchesSearch =
        licence.licenceNumber.toLowerCase().includes(query) ||
        licence.licenceType.toLowerCase().includes(query) ||
        licence.issuingAuthority.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        licence.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [licences, search, statusFilter]);

  // Calculate summary card values
  const summary = useMemo<LicenceSummary>(() => {
    return {
      total: licences.length,

      active: licences.filter(
        (licence) => licence.status === "active"
      ).length,

      expiringSoon: licences.filter(
        (licence) => licence.status === "expiring-soon"
      ).length,

      expired: licences.filter(
        (licence) => licence.status === "expired"
      ).length,
    };
  }, [licences]);

  // Add a new company licence
  const addLicence = async (
    data: CompanyLicenceFormData
  ): Promise<boolean> => {
    try {
      setSaving(true);
      setError(null);

      const newLicence = await createCompanyLicence(data);

      setLicences((previous) => [
        ...previous,
        newLicence,
      ]);

      return true;
    } catch {
      setError("CREATE_LICENCE_FAILED");
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Edit an existing company licence
  const editLicence = async (
    id: string,
    data: CompanyLicenceFormData
  ): Promise<boolean> => {
    try {
      setSaving(true);
      setError(null);

      const updatedLicence = await updateCompanyLicence(
        id,
        data
      );

      setLicences((previous) =>
        previous.map((licence) =>
          licence.id === id
            ? updatedLicence
            : licence
        )
      );

      return true;
    } catch {
      setError("UPDATE_LICENCE_FAILED");
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Reset search and status filters
  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
  };

  return {
    licences,
    filteredLicences,
    summary,
    loading,
    saving,
    error,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    loadLicences,
    addLicence,
    editLicence,
    resetFilters,
  };
}