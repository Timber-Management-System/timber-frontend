// 'use client';

// /**
//  * FR-43 Export Sales – data-loading hook.
//  * Keeps loading and error states consistent with the rest of the app.
//  * A data-fetching library may replace this later (see docs/decisions/).
//  */
// import { useEffect, useState } from 'react';

// import { listExportSales } from '../api/export-sales.api';
// import type { ExportSaleItem } from '../types/export-sales.types';

// export function useExportSales() {
//   const [items, setItems] = useState<ExportSaleItem[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<unknown>(null);

//   useEffect(() => {
//     let cancelled = false;

//     listExportSales()
//       .then((data) => {
//         if (!cancelled) setItems(data);
//       })
//       .catch((err: unknown) => {
//         if (!cancelled) setError(err);
//       })
//       .finally(() => {
//         if (!cancelled) setLoading(false);
//       });

//     return () => {
//       cancelled = true;
//     };
//   }, []);

//   return { items, loading, error };
// }


'use client';

/**
 * FR-43 Export Sales – data-loading and mutation hook.
 */
import { useCallback, useEffect, useState } from 'react';

import { createExportSale, listExportSales } from '../api/export-sales.api';
import type { ExportSaleCreateInput, ExportSaleItem } from '../types/export-sales.types';

export function useExportSales() {
  const [items, setItems] = useState<ExportSaleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);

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

  const createOrder = useCallback(async (input: ExportSaleCreateInput): Promise<ExportSaleItem> => {
    setSubmitting(true);
    setSubmitError(null);

    try {
      const created = await createExportSale(input);
      setItems((prev) => [created, ...prev]);
      return created;
    } catch (err: unknown) {
      setSubmitError(err);
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, []);

  return { items, loading, error, createOrder, submitting, submitError };
}