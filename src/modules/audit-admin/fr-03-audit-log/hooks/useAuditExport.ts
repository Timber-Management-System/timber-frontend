'use client';

import { useCallback, useState } from 'react';
import { exportAuditLogsCsv } from '../api/auditLogApi';
import type { AuditFilters } from '../types/auditLog';

function saveFile(file: Blob, filename: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function useAuditExport(filters: AuditFilters) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  const exportCsv = useCallback(async () => {
    setIsExporting(true);
    setExportError(false);

    try {
      saveFile(await exportAuditLogsCsv(filters), `audit-log-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch {
      setExportError(true);
    } finally {
      setIsExporting(false);
    }
  }, [filters]);

  return { exportCsv, isExporting, exportError };
}