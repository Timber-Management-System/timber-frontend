// import { PagePlaceholder } from '@/shared/components/layout/PagePlaceholder';

// export default function Page() {
//   return (
//     <PagePlaceholder
//       title="Stock take & low-stock alerts"
//       requirement="FR-32"
//       codeFolder="src/modules/inventory/fr-32-stock-take-alerts"
//     />
//   );
// }

import { StockTakeAlertsPage } from '@/modules/inventory/fr-32-stock-take-alerts';

export default function Page() {
  return <StockTakeAlertsPage />;
}

