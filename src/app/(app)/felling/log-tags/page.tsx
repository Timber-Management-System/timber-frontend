import { Suspense } from 'react';
import { LogTagsPage } from '@/modules/felling/fr-17-log-tags';

export default function Page() {
  return (
    <Suspense fallback={<p>Loading log records...</p>}>
      <LogTagsPage />
    </Suspense>
  );
}