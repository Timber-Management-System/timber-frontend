import { CustomerDetailPage } from '@/modules/reports/fr-53-sales-receivables';

export default async function Page({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  return <CustomerDetailPage customerId={customerId} />;
}
