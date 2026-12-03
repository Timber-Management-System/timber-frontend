import { RecordOutput } from '@/modules/sawmill/fr-25-processing-orders';
export default async function Page({params}: {params: Promise<{orderId:string}>}) { const {orderId} = await params; return <RecordOutput id={orderId} />; }
