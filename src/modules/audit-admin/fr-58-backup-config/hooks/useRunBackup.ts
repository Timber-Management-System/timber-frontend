'use client';

import { useCallback, useState } from 'react';
import { runBackup } from '../api/backupConfigApi';
import { errorCodeOf, type BackupErrorCode } from '../types/backupConfig';

export function useRunBackup(onStarted: () => void) {
  const [isStarting, setIsStarting] = useState(false);
  const [errorCode, setErrorCode] = useState<BackupErrorCode | null>(null);

  const run = useCallback(async () => {
    setIsStarting(true);
    setErrorCode(null);

    try {
      await runBackup();
      onStarted();
    } catch (error) {
      setErrorCode(errorCodeOf(error));
    } finally {
      setIsStarting(false);
    }
  }, [onStarted]);

  return { run, isStarting, errorCode };
}