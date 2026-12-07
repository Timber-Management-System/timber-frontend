import { Suspense } from 'react';
import { BackupConfigPage } from '@/modules/audit-admin/fr-58-backup-config';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BackupConfigPage />
    </Suspense>
  );
}