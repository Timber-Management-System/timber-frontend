'use client';

import { useCallback, useEffect, useState } from 'react';

import { useSession } from '@/shared/lib/auth/SessionProvider';

import {
  approveExportRun,
  createAccountMapping,
  downloadExportRunFile,
  getAccountingExportWorkspace,
  retryAccountingExport,
  runAccountingExport,
  saveConnectionConfig,
  testAccountingConnection,
  toggleAccountMappingStatus,
  updateAccountMapping,
} from '../api/accounting-export.api';
import type {
  AccountingConnectionConfig,
  AccountingExportWorkspace,
  AccountMapping,
  AccountMappingInput,
  ConnectionTestResult,
  ExportDownloadFormat,
  ExportRun,
} from '../types/accounting-export.types';

export type BusyAction = 'save-config' | 'test' | 'run' | 'retry' | 'approve' | null;

export function useAccountingExport() {
  const { user } = useSession();
  const actorName = user?.fullName || 'Accountant';
  const actorId = user?.id != null ? String(user.id) : undefined;

  const [workspace, setWorkspace] = useState<AccountingExportWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await getAccountingExportWorkspace();
      setWorkspace(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAccountingExportWorkspace()
      .then((data) => {
        if (active) setWorkspace(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveConfig = useCallback(
    async (config: AccountingConnectionConfig): Promise<AccountingConnectionConfig> => {
      setBusyAction('save-config');
      try {
        const saved = await saveConnectionConfig(config, actorName);
        setWorkspace((prev) => (prev ? { ...prev, config: saved } : prev));
        return saved;
      } finally {
        setBusyAction(null);
      }
    },
    [actorName],
  );

  const testConnection = useCallback(async (config: AccountingConnectionConfig): Promise<ConnectionTestResult> => {
    setBusyAction('test');
    try {
      const result = await testAccountingConnection(config);
      setTestResult(result);
      return result;
    } finally {
      setBusyAction(null);
    }
  }, []);

  const runExport = useCallback(
    async (config: AccountingConnectionConfig, idempotencyKey?: string, overlapReason?: string): Promise<ExportRun> => {
      setBusyAction('run');
      try {
        const saved = await saveConnectionConfig(config, actorName);
        const created = await runAccountingExport(saved, actorName, actorId, idempotencyKey, overlapReason);
        setWorkspace((prev) => {
          if (!prev) return prev;
          const exists = prev.runs.some((r) => r.id === created.id);
          return { ...prev, config: saved, runs: exists ? prev.runs : [created, ...prev.runs] };
        });
        return created;
      } finally {
        setBusyAction(null);
      }
    },
    [actorId, actorName],
  );

  const retryRun = useCallback(
    async (runId: string, idempotencyKey?: string): Promise<ExportRun> => {
      setBusyAction('retry');
      try {
        const created = await retryAccountingExport(runId, actorName, actorId, idempotencyKey);
        setWorkspace((prev) => {
          if (!prev) return prev;
          const exists = prev.runs.some((r) => r.id === created.id);
          return { ...prev, runs: exists ? prev.runs : [created, ...prev.runs] };
        });
        return created;
      } finally {
        setBusyAction(null);
      }
    },
    [actorId, actorName],
  );

  const approveRun = useCallback(
    async (runId: string, note: string): Promise<ExportRun> => {
      setBusyAction('approve');
      try {
        const updated = await approveExportRun(runId, note, actorName, actorId);
        setWorkspace((prev) =>
          prev ? { ...prev, runs: prev.runs.map((r) => (r.id === updated.id ? updated : r)) } : prev,
        );
        return updated;
      } finally {
        setBusyAction(null);
      }
    },
    [actorId, actorName],
  );

  const saveMapping = useCallback(async (input: AccountMappingInput, editingId?: string): Promise<AccountMapping> => {
    const saved = editingId ? await updateAccountMapping(editingId, input) : await createAccountMapping(input);
    setWorkspace((prev) => {
      if (!prev) return prev;
      const mappings = editingId
        ? prev.mappings.map((m) => (m.id === saved.id ? saved : m))
        : [...prev.mappings, saved];
      return { ...prev, mappings };
    });
    return saved;
  }, []);

  const toggleMapping = useCallback(async (id: string, reason: string): Promise<AccountMapping> => {
    const updated = await toggleAccountMappingStatus(id, reason);
    setWorkspace((prev) =>
      prev ? { ...prev, mappings: prev.mappings.map((m) => (m.id === updated.id ? updated : m)) } : prev,
    );
    return updated;
  }, []);

  const downloadRun = useCallback(
    async (run: ExportRun, format?: ExportDownloadFormat): Promise<void> => {
      await downloadExportRunFile(run, workspace?.mappings ?? [], format);
    },
    [workspace?.mappings],
  );

  return {
    workspace,
    currentUserId: actorId,
    loading,
    error,
    busyAction,
    testResult,
    clearTestResult: () => setTestResult(null),
    reload: load,
    saveConfig,
    testConnection,
    runExport,
    retryRun,
    approveRun,
    saveMapping,
    toggleMapping,
    downloadRun,
  };
}
