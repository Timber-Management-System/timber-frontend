'use client';

import { useEffect, useState } from 'react';
import { fetchAuditSummary } from '../api/auditLogApi';
import type { AuditFilters, AuditSummary } from '../types/auditLog';

interface Result {
  key: string; 
  summary: AuditSummary | null;
}

export function useAuditSummary(filters: AuditFilters) {
  const key = JSON.stringify({ ...filters, action: undefined });
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    let ignore = false;

    fetchAuditSummary(JSON.parse(key) as AuditFilters)
      .then((summary) => {
        if (!ignore) setResult({ key, summary });
      })
      .catch(() => {
        if (!ignore) setResult({ key, summary: null });
      });

    return () => {
      ignore = true;
    };
  }, [key]);

  return { summary: result?.summary ?? null, isLoading: result?.key !== key };
}