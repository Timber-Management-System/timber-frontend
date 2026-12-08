import { ReceiptDocumentPage } from '@/modules/sales/fr-39-invoicing-payments';

export default async function Page({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  return <ReceiptDocumentPage paymentId={decodeURIComponent(paymentId)} />;
}
