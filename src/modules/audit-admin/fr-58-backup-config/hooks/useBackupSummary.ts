'use client';

import { useEffect, useState } from 'react';
import { fetchBackupSummary } from '../api/backupConfigApi';
import type { BackupSummary } from '../types/backupConfig';

interface Result {
  key: string;
  summary: BackupSummary | null; 
}

export function useBackupSummary(refreshKey: string) {
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    let ignore = false;

    fetchBackupSummary()
      .then((summary) => {
        if (!ignore) setResult({ key: refreshKey, summary });
      })
      .catch(() => {
        if (!ignore) setResult({ key: refreshKey, summary: null });
      });

    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  return { summary: result?.summary ?? null, isLoading: result?.key !== refreshKey };
}