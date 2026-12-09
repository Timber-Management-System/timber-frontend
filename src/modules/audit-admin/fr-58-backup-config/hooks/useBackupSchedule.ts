'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchBackupSchedule, saveBackupSchedule } from '../api/backupConfigApi';
import { errorCodeOf, type BackupErrorCode, type BackupSchedule } from '../types/backupConfig';

interface Result {
  key: number; 
  schedule: BackupSchedule | null; 
}

export function useBackupSchedule(onSaved?: () => void) {
  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<BackupErrorCode | null>(null);

  useEffect(() => {
    let ignore = false;

    fetchBackupSchedule()
      .then((schedule) => {
        if (!ignore) setResult({ key: reloads, schedule });
      })
      .catch(() => {
        if (!ignore) setResult({ key: reloads, schedule: null });
      });

    return () => {
      ignore = true;
    };
  }, [reloads]);

  const isLoading = result?.key !== reloads;
  const schedule = result?.schedule ?? null;
  const hasError = !isLoading && schedule === null;

  const save = useCallback(
    async (next: BackupSchedule) => {
      setIsSaving(true);
      setErrorCode(null);

      try {
        const saved = await saveBackupSchedule(next);
        setResult({ key: reloads, schedule: saved });
        onSaved?.();
        return true;
      } catch (error) {
        setErrorCode(errorCodeOf(error));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [reloads, onSaved],
  );

  const retry = useCallback(() => {
    setResult(null);
    setReloads((count) => count + 1);
  }, []);

  return { schedule, isLoading, hasError, save, isSaving, errorCode, retry };
}