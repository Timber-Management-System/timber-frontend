'use client';

/** FR-11 · species (with the BR-02 flag) and the open FR-10 lots, for the dropdowns. */
import { useEffect, useState } from 'react';

import { SPECIES, getTreeFormOptions, type SpeciesOption, type TreeFormOptions } from '../api/tree-survey.api';

export interface SiteLotOption {
  value: string;
  label: string;
}

const EMPTY: TreeFormOptions = { species: [], lots: [] };

export function useTreeFormOptions(): { species: SpeciesOption[]; siteLots: SiteLotOption[] } {
  const [options, setOptions] = useState<TreeFormOptions>(EMPTY);
  useEffect(() => {
    let cancelled = false;
    getTreeFormOptions()
      .then((loaded) => {
        if (!cancelled) setOptions(loaded);
      })
      .catch(() => {
        if (!cancelled) setOptions({ species: SPECIES, lots: [] });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return { species: options.species, siteLots: options.lots };
}
