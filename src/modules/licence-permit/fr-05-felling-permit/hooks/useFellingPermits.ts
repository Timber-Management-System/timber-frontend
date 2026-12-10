
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getFellingPermits,
  createFellingPermit,
  updateFellingPermit,
  uploadPermitDocument,
  FellingPermitValidationError,
} from "../api/fellingPermitApi";

import type {
  FellingPermit,
  FellingPermitFormData,
  PermitStatusFilter,
  PermitSummary,
} from "../types/fellingPermit";

import type {
  PermitValidationErrors,
} from "../schemas/fellingPermitValidation";

// Supported document validation error keys
const DOCUMENT_ERROR_KEYS = [
  "fr05.documents.invalidType",
  "fr05.documents.emptyFile",
  "fr05.documents.fileTooLarge",
];

// Resolve document upload errors
function resolveDocumentError(
  error: unknown
): string {
  if (
    error instanceof Error &&
    DOCUMENT_ERROR_KEYS.includes(error.message)
  ) {
    return error.message;
  }

  return "fr05.documents.uploadError";
}

export function useFellingPermits() {
  // 1. Permit records
  const [permits, setPermits] = useState<
    FellingPermit[]
  >([]);

  // 2. Loading and error states
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<
    string | null
  >(null);

  // Action-specific errors
  const [actionError, setActionError] =
    useState<string | null>(null);

  // Field-specific API validation errors
  const [validationErrors, setValidationErrors] =
    useState<PermitValidationErrors>({});

  // 3. Search and filter states
  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState<PermitStatusFilter>("all");

  // 4. Action states
  const [saving, setSaving] = useState(false);

  const [uploading, setUploading] =
    useState(false);

  // Clear action-specific errors
  function clearActionErrors() {
    setActionError(null);
    setValidationErrors({});
  }

  // 5. Load permit records manually
  const loadPermits = useCallback(async () => {
    setLoading(true);
    setError(null);
    setActionError(null);
    setValidationErrors({});

    try {
      const data = await getFellingPermits();

      setPermits(data);
    } catch {
      setError("LOAD_PERMITS_FAILED");
    } finally {
      setLoading(false);
    }
  }, []);

  // 6. Load records when page opens
  useEffect(() => {
    let cancelled = false;

    getFellingPermits()
      .then((data) => {
        if (!cancelled) {
          setPermits(data);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("LOAD_PERMITS_FAILED");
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

  // 7. Search and filter permit records
  const filteredPermits = useMemo(() => {
    const searchTerm = search
      .trim()
      .toLowerCase();

    return permits.filter((permit) => {
      const matchesSearch =
        permit.permitNumber
          .toLowerCase()
          .includes(searchTerm) ||

        permit.siteId
          .toLowerCase()
          .includes(searchTerm) ||

        permit.siteName
          .toLowerCase()
          .includes(searchTerm) ||

        (permit.lotId ?? "")
          .toLowerCase()
          .includes(searchTerm) ||

        permit.issuingAuthority
          .toLowerCase()
          .includes(searchTerm) ||

        permit.species.some((item) =>
          item.speciesName
            .toLowerCase()
            .includes(searchTerm)
        );

      const matchesStatus =
        statusFilter === "all" ||
        permit.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [permits, search, statusFilter]);

  // 8. Calculate summary card values
  const summary = useMemo<PermitSummary>(() => {
    return {
      total: permits.length,

      active: permits.filter(
        (permit) => permit.status === "active"
      ).length,

      expiringSoon: permits.filter(
        (permit) =>
          permit.status === "expiring-soon"
      ).length,

      expired: permits.filter(
        (permit) => permit.status === "expired"
      ).length,
    };
  }, [permits]);

  // 9. Create a new permit
  async function addPermit(
    data: FellingPermitFormData
  ): Promise<boolean> {
    if (saving || uploading || loading) {
      return false;
    }

    setSaving(true);
    clearActionErrors();

    try {
      const newPermit =
        await createFellingPermit(data);

      setPermits((previous) => [
        ...previous,
        newPermit,
      ]);

      return true;
    } catch (caughtError: unknown) {
      if (
        caughtError instanceof
        FellingPermitValidationError
      ) {
        setValidationErrors(
          caughtError.errors
        );
      }

      setActionError(
        "fr05.form.saveError"
      );

      return false;
    } finally {
      setSaving(false);
    }
  }

  // 10. Update an existing permit
  async function editPermit(
    id: string,
    data: FellingPermitFormData
  ): Promise<boolean> {
    if (saving || uploading || loading) {
      return false;
    }

    setSaving(true);
    clearActionErrors();

    try {
      const updatedPermit =
        await updateFellingPermit(id, data);

      setPermits((previous) =>
        previous.map((permit) =>
          permit.id === id
            ? updatedPermit
            : permit
        )
      );

      return true;
    } catch (caughtError: unknown) {
      if (
        caughtError instanceof
        FellingPermitValidationError
      ) {
        setValidationErrors(
          caughtError.errors
        );
      }

      setActionError(
        "fr05.form.updateError"
      );

      return false;
    } finally {
      setSaving(false);
    }
  }

  // 11. Upload supporting document
  async function uploadDocument(
    permitId: string,
    file: File
  ): Promise<boolean> {
    if (uploading || saving || loading) {
      return false;
    }

    setUploading(true);
    clearActionErrors();

    try {
      const updatedPermit =
        await uploadPermitDocument(
          permitId,
          file
        );

      setPermits((previous) =>
        previous.map((permit) =>
          permit.id === permitId
            ? updatedPermit
            : permit
        )
      );

      return true;
    } catch (caughtError: unknown) {
      setActionError(
        resolveDocumentError(caughtError)
      );

      return false;
    } finally {
      setUploading(false);
    }
  }

  // 12. Reset search and status filter
  function resetFilters() {
    setSearch("");
    setStatusFilter("all");
  }

  // 13. Clear current errors
  function clearError() {
    setError(null);
    clearActionErrors();
  }

  // 14. Return values for frontend components
  return {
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

    loadPermits,
    addPermit,
    editPermit,
    uploadDocument,

    resetFilters,
    clearError,
    clearActionErrors,
  };
}
