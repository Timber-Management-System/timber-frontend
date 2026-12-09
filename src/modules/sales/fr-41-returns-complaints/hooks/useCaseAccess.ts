'use client';

import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import type { LedgerCase } from '@/shared/types/sales-ledger';

import type { Actor } from '../api/returns.api';

/**
 * Who may do what on a return / complaint:
 *
 *   Raise a case             customers-sales C   (Sales Officer)
 *   Reply, resolve, close    customers-sales U   (Sales Officer)
 *   Inspect returned goods   inventory U         (Yard Manager, on a phone at the yard)
 *   Approve credit note      customers-sales A or invoices-payments A (Management, Owner, Accountant)
 *   Approve write-off only   also inventory A    (Yard Manager)
 *
 * Four-eyes (BR-07): nobody approves a resolution they proposed. The backend checks all of this again.
 */
export function useCaseAccess() {
  const { user } = useSession();
  const canCreate = usePermission('customers-sales', 'C');
  const canUpdate = usePermission('customers-sales', 'U');
  const canInspect = usePermission('inventory', 'U');
  const salesA = usePermission('customers-sales', 'A');
  const financeA = usePermission('invoices-payments', 'A');
  const inventoryA = usePermission('inventory', 'A');
  const actor: Actor = { id: user?.id ?? '', name: user?.fullName ?? '' };

  const canApprove = (c: LedgerCase) => salesA || financeA || (inventoryA && c.resolution?.type !== 'CREDIT_NOTE');
  const isOwnProposal = (c: LedgerCase) => Boolean(c.resolution && c.resolution.requestedBy === actor.name);

  return { actor, canCreate, canUpdate, canInspect, canApprove, isOwnProposal };
}
