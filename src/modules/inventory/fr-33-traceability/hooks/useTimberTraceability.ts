'use client';

import { useState } from 'react';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import { MOCK_TRACE_RECORDS, searchTraceRecord } from '../api/traceability.api';
import { EMPTY_TRACE_RECORD } from '../api/trace-mapper';
import { validateTraceQuery } from '../schemas/traceSearch.schema';
import type { TimberTraceRecord, TraceableEntityType } from '../types/traceability.types';

export function useTimberTraceability() {
  // With the real backend the page starts empty; the sample LOG-001 record exists only in mock mode.
  const [searchQuery, setSearchQuery] = useState(USE_MOCK_API ? 'LOG-001' : '');
  const [entityType, setEntityType] = useState<TraceableEntityType | 'ALL'>('ALL');
  const [activeRecord, setActiveRecord] = useState<TimberTraceRecord>(
    USE_MOCK_API ? MOCK_TRACE_RECORDS[0] : EMPTY_TRACE_RECORD,
  );
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [notFoundQuery, setNotFoundQuery] = useState<string | null>(null);

  const runSearch = async (
    overrideQuery?: string,
    overrideType?: TraceableEntityType | 'ALL'
  ) => {
    const targetQuery = overrideQuery ?? searchQuery;
    const targetType = overrideType ?? entityType;

    const validation = validateTraceQuery(targetQuery);
    if (!validation.valid) {
      setErrorKey(validation.errorKey ?? 'validation.required');
      setNotFoundQuery(null);
      return;
    }

    setErrorKey(null);
    setNotFoundQuery(null);
    setLoading(true);

    try {
      const matched = await searchTraceRecord(targetQuery, targetType);
      if (matched) {
        setActiveRecord(matched);
      } else {
        setNotFoundQuery(targetQuery.trim());
      }
    } catch {
      setErrorKey('common.loadError');
    } finally {
      setLoading(false);
    }
  };

  const handleEntityTypeChange = (nextType: TraceableEntityType | 'ALL') => {
    setEntityType(nextType);
    setErrorKey(null);
    setNotFoundQuery(null);

    if (nextType === 'ALL' || !USE_MOCK_API) return;
    const sampleForType = MOCK_TRACE_RECORDS.find((r) => r.entityType === nextType);
    if (sampleForType) {
      setSearchQuery(sampleForType.queryCode);
      setActiveRecord(sampleForType);
    }
  };

  const quickSelect = (code: string) => {
    setSearchQuery(code);
    setEntityType('ALL');
    void runSearch(code, 'ALL');
  };

  const resetSearch = () => {
    setSearchQuery(USE_MOCK_API ? 'LOG-001' : '');
    setEntityType('ALL');
    setErrorKey(null);
    setNotFoundQuery(null);
    setActiveRecord(USE_MOCK_API ? MOCK_TRACE_RECORDS[0] : EMPTY_TRACE_RECORD);
  };

  return {
    searchQuery,
    setSearchQuery,
    entityType,
    setEntityType: handleEntityTypeChange,
    activeRecord,
    loading,
    errorKey,
    notFoundQuery,
    runSearch,
    quickSelect,
    resetSearch,
  };
}