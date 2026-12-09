import { redirect } from 'next/navigation';

/** Old link: a record opens as a dialog on the list now. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/site-tree/replanting?record=${encodeURIComponent(id)}`);
}
