'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchSettings, saveSettings } from '../api/backupConfigApi';
import { errorCodeOf, type BackupErrorCode, type SettingsSection, type SystemSettings } from '../types/backupConfig';

export function useSettingsSection<S extends SettingsSection>(section: S) {
  type Value = SystemSettings[S];

  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState<{ key: number; value: Value | null } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<BackupErrorCode | null>(null);

  useEffect(() => {
    let ignore = false;

    fetchSettings(section)
      .then((value) => {
        if (!ignore) setResult({ key: reloads, value });
      })
      .catch(() => {
        if (!ignore) setResult({ key: reloads, value: null });
      });

    return () => {
      ignore = true;
    };
  }, [section, reloads]);

  const isLoading = result?.key !== reloads;
  const settings = result?.value ?? null;
  const hasError = !isLoading && settings === null;

  const save = useCallback(
    async (next: Value) => {
      setIsSaving(true);
      setErrorCode(null);

      try {
        const saved = await saveSettings(section, next);
        setResult({ key: reloads, value: saved });
        return true;
      } catch (error) {
        setErrorCode(errorCodeOf(error));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [section, reloads],
  );

  const retry = useCallback(() => {
    setResult(null);
    setReloads((count) => count + 1);
  }, []);

  return { settings, isLoading, hasError, save, isSaving, errorCode, retry };
}