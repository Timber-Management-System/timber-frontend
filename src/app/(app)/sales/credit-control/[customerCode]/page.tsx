import { CustomerCreditPage } from '@/modules/sales/fr-40-credit-control';

export default async function Page({ params }: { params: Promise<{ customerCode: string }> }) {
  const { customerCode } = await params;
  return <CustomerCreditPage customerCode={decodeURIComponent(customerCode)} />;
}
