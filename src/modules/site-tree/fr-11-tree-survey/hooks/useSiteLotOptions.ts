'use client';

/** FR-11 · the FR-10 sites/lots, for the Site / lot dropdowns. */
import { useEffect, useState } from 'react';

import { listAllSiteLots, siteLotName } from '@/modules/site-tree/fr-10-site-lot';

export interface SiteLotOption {
  value: string;
  label: string;
}

export function useSiteLotOptions(): SiteLotOption[] {
  const [options, setOptions] = useState<SiteLotOption[]>([]);
  useEffect(() => {
    let cancelled = false;
    listAllSiteLots()
      .then((all) => {
        if (!cancelled) setOptions(all.map((s) => ({ value: s.id, label: siteLotName(s) })));
      })
      .catch(() => {
        if (!cancelled) setOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return options;
}
