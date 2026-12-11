import type { QrTag } from '@/web-requirements/wr-07-printing';

import type { LogTag } from '../types/log-tags.types';

/** m³ with up to 3 decimals. */
export const m3 = (value: number) => String(Math.round(value * 1000) / 1000);

/** What is printed beside the QR on a log tag. */
export function tagFor(log: LogTag, t: (key: string, values?: Record<string, string | number>) => string): QrTag {
  return {
    value: log.logId,
    lines: [
      t('logTags.tag.tree', { tree: log.treeId, species: log.species, n: log.sequence, of: log.ofLogs }),
      t('logTags.tag.size', { length: log.length, diameter: log.diameter, volume: m3(log.volumeM3) }),
      t('logTags.tag.permit', { permit: log.permitId, record: log.felledRef }),
      log.siteLot,
    ],
  };
}
