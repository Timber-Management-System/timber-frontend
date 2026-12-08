import { InvoiceDocumentPage } from '@/modules/sales/fr-39-invoicing-payments';

export default async function Page({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params;
  return <InvoiceDocumentPage invoiceId={decodeURIComponent(invoiceId)} />;
}
