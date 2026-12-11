'use client';

import { useCallback, useState } from 'react';
import { restoreBackup } from '../api/backupConfigApi';
import { errorCodeOf, type BackupErrorCode, type RestoreRequest } from '../types/backupConfig';

export function useRestoreBackup() {
  const [isRestoring, setIsRestoring] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [errorCode, setErrorCode] = useState<BackupErrorCode | null>(null);

  const restore = useCallback(async (id: number, request: RestoreRequest) => {
    setIsRestoring(true);
    setErrorCode(null);

    try {
      await restoreBackup(id, request);
      setIsDone(true);
    } catch (error) {
      setErrorCode(errorCodeOf(error));
    } finally {
      setIsRestoring(false);
    }
  }, []);

  return { restore, isRestoring, isDone, errorCode };
}