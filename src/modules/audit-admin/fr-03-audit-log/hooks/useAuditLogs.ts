'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { DEFAULT_PAGE_SIZE, fetchAuditLogs } from '../api/auditLogApi';
import { buildAuditParams, parseAuditParams } from '../schemas/auditLogParams';
import type { AuditFilters, AuditLogPage } from '../types/auditLog';

interface FetchResult {
  key: string; 
  page: AuditLogPage | null;
  failed: boolean;
}

export function useAuditLogs() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { filters, page } = useMemo(() => parseAuditParams(searchParams), [searchParams]);

  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState<FetchResult | null>(null);

  const requestKey = `${searchParams.toString()}#${reloads}`;

  useEffect(() => {
    let ignore = false;

    fetchAuditLogs({ filters, page })
      .then((data) => {
        if (!ignore) setResult({ key: requestKey, page: data, failed: false });
      })
      .catch(() => {
        if (!ignore) setResult({ key: requestKey, page: null, failed: true });
      });

    return () => {
      ignore = true; 
    };
  }, [filters, page, requestKey]);

  const isLoading = result?.key !== requestKey;
  const data = result?.page ?? null;
  const hasError = !isLoading && result?.failed === true;
  const totalPages = data ? Math.max(1, Math.ceil(data.totalItems / (data.pageSize || DEFAULT_PAGE_SIZE))) : 1;

  const navigate = useCallback(
    (nextFilters: AuditFilters, nextPage: number) => {
      const query = buildAuditParams(nextFilters, nextPage).toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  const applyFilters = useCallback((next: AuditFilters) => navigate(next, 1), [navigate]);
  const clearFilters = useCallback(() => navigate({}, 1), [navigate]);
  const goToPage = useCallback((next: number) => navigate(filters, next), [navigate, filters]);
  const retry = useCallback(() => setReloads((count) => count + 1), []);

  return { filters, page, totalPages, data, isLoading, hasError, applyFilters, clearFilters, goToPage, retry };
}