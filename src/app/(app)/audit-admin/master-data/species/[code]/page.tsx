import { SpeciesDetailPage } from '@/modules/audit-admin/fr-57-master-data';

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <SpeciesDetailPage code={decodeURIComponent(code)} />;
}
