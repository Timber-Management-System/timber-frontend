'use client';

/**
 * Loads the FR-09 documents. A data-fetching library is not decided yet (docs/decisions/), so this
 * is a small hook with loading and error states. Filtering and paging run in the browser for now;
 * move them to query parameters when the backend supports them.
 *
 * `replace(doc)` swaps in the document the API returned after a popup saved it, so the table and
 * the summary cards update at once without reloading the list.
 */
import { useCallback, useEffect, useState } from 'react';

import { listPermitDocuments } from '../api/permit-documents.api';
import type { PermitDocument } from '../types/permit-document.types';

export function usePermitDocuments() {
  const [docs, setDocs] = useState<PermitDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    let cancelled = false;
    listPermitDocuments()
      .then((data) => {
        if (!cancelled) setDocs(data);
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

  useEffect(() => load(), [load]);

  /** Insert a new document at the top, or replace an existing one with the same id. */
  const replace = useCallback((doc: PermitDocument) => {
    setDocs((list) =>
      list.some((d) => d.id === doc.id) ? list.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...list],
    );
  }, []);

  return { docs, loading, error, replace, reload: load };
}
