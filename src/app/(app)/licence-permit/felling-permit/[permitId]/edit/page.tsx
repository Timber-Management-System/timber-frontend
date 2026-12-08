import { FellingPermitFormPage } from '@/modules/licence-permit/fr-05-felling-permit';

export default async function Page({ params }: { params: Promise<{ permitId: string }> }) {
  const { permitId } = await params;
  return <FellingPermitFormPage permitId={decodeURIComponent(permitId)} />;
}
