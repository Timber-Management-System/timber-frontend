import { PortalInvoicePage } from '@/modules/sales/fr-42-customer-portal';

export default async function Page({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params;
  return <PortalInvoicePage invoiceId={decodeURIComponent(invoiceId)} />;
}
