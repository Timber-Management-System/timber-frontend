import { PortalOrderPage } from '@/modules/sales/fr-42-customer-portal';

export default async function Page({ params }: { params: Promise<{ orderRef: string }> }) {
  const { orderRef } = await params;
  return <PortalOrderPage orderRef={decodeURIComponent(orderRef)} />;
}
