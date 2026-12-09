import { CaseDetailPage } from '@/modules/sales/fr-41-returns-complaints';

export default async function Page({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  return <CaseDetailPage caseId={decodeURIComponent(caseId)} />;
}
