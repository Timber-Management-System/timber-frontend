import { CustomerDetailPage } from '@/modules/reports/fr-53-sales-receivables';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  return {
    title: `Customer ${customerId} | TimberTrack`,
    description: `Detailed customer account statement, credit metrics, purchases ledger, payment schedule and transactions for ${customerId}.`,
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  return <CustomerDetailPage customerId={customerId} />;
}
