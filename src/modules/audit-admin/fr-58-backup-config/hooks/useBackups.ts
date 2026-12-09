'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchBackups } from '../api/backupConfigApi';
import { BACKUP_PAGE_SIZE, type BackupPage, type BackupType } from '../types/backupConfig';

const POLL_MS = 3000;

interface Result {
  key: string; 
  page: BackupPage | null; 
}

export function useBackups() {
  const [type, setType] = useState<BackupType | undefined>();
  const [page, setPage] = useState(1);
  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const key = `${type ?? ''}|${page}`;

  useEffect(() => {
    let ignore = false;

    fetchBackups({ filters: { type }, page, pageSize: BACKUP_PAGE_SIZE })
      .then((data) => {
        if (!ignore) setResult({ key, page: data });
      })
      .catch(() => {
        if (!ignore) setResult({ key, page: null });
      });

    return () => {
      ignore = true; 
    };
  }, [type, page, key, reloads]);

  const isLoading = result?.key !== key;
  const data = result?.page ?? null;
  const hasError = !isLoading && result?.page === null;
  const hasRunning = data?.items.some((backup) => backup.status === 'RUNNING') ?? false;
  const totalPages = data ? Math.max(1, Math.ceil(data.totalItems / data.pageSize)) : 1;

  useEffect(() => {
    if (!hasRunning) return;

    const id = setInterval(() => setReloads((count) => count + 1), POLL_MS);
    return () => clearInterval(id);
  }, [hasRunning]);

  const changeType = useCallback((next?: BackupType) => {
    setType(next);
    setPage(1);
  }, []);

  const refresh = useCallback(() => {
    setPage(1);
    setReloads((count) => count + 1);
  }, []);

  const retry = useCallback(() => {
    setResult(null);
    setReloads((count) => count + 1);
  }, []);

  return { type, page, totalPages, data, isLoading, hasError, hasRunning, setPage, changeType, refresh, retry };
}