import { Suspense } from 'react';
import { AuditLogPage } from '@/modules/audit-admin/fr-03-audit-log';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AuditLogPage />
    </Suspense>
  );
}
