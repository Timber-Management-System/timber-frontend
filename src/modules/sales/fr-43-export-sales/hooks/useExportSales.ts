'use client';

/**
 * FR-43 Export Sales - loads export orders for the list page.
 * `replace(item)` updates a row in place after a popup saves, uploads a doc, or decides it.
 */
import { useCallback, useEffect, useState } from 'react';

import { listExportSales } from '../api/export-sales.api';
import type { ExportSaleItem } from '../types/export-sales.types';

export function useExportSales() {
  const [items, setItems] = useState<ExportSaleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    listExportSales()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Insert a new order at the top, or replace an existing one with the same id. */
  const replace = useCallback((item: ExportSaleItem) => {
    setItems((list) =>
      list.some((i) => i.id === item.id) ? list.map((i) => (i.id === item.id ? item : i)) : [item, ...list],
    );
  }, []);

  return { items, loading, error, replace };
}
