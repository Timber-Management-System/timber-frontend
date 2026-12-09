import { CreditNoteDocumentPage } from '@/modules/sales/fr-41-returns-complaints';

export default async function Page({ params }: { params: Promise<{ creditNoteId: string }> }) {
  const { creditNoteId } = await params;
  return <CreditNoteDocumentPage creditNoteId={decodeURIComponent(creditNoteId)} />;
}
