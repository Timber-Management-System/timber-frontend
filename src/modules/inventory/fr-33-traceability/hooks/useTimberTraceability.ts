'use client';

import { useState } from 'react';
import { MOCK_TRACE_RECORDS, searchTraceRecord } from '../api/traceability.api';
import { validateTraceQuery } from '../schemas/traceSearch.schema';
import type { TimberTraceRecord, TraceableEntityType } from '../types/traceability.types';

export function useTimberTraceability() {
  const [searchQuery, setSearchQuery] = useState('LOG-001');
  const [entityType, setEntityType] = useState<TraceableEntityType | 'ALL'>('ALL');
  const [activeRecord, setActiveRecord] = useState<TimberTraceRecord>(MOCK_TRACE_RECORDS[0]);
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

    if (nextType === 'ALL') return;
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
    setSearchQuery('LOG-001');
    setEntityType('ALL');
    setErrorKey(null);
    setNotFoundQuery(null);
    setActiveRecord(MOCK_TRACE_RECORDS[0]);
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