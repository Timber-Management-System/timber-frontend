import { Suspense } from 'react';
import { SalesReceivablesPage } from '@/modules/reports/fr-53-sales-receivables';

export const metadata = {
  title: 'Sales & Receivables Report | TimberTrack',
  description:
    'Comprehensive overview of revenue, sales volume, customer aging balances, collection status and credit risk.',
};

export default function Page() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading sales &amp; receivables report...</div>}>
      <SalesReceivablesPage />
    </Suspense>
  );
}
