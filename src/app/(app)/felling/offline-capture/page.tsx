import { Suspense } from 'react';

import { OfflineCapturePage } from '@/modules/felling/fr-19-offline-capture';

/** FR-19 · Offline field capture, pending sync queue and sync review (?view=queue | review). */
export default function Page() {
  return (
    <Suspense>
      <OfflineCapturePage />
    </Suspense>
  );
}
