import { CustomerDetailsView } from "@/modules/sales/fr-35-customers/components/CustomerDetailsView";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomerDetailsView customerId={id} basePath="/sales/customers" />;
}