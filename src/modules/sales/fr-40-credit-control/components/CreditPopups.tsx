'use client';

/**
 * The popups shared by the credit control list and the customer credit page, plus the permission
 * checks behind them, so both pages offer the same actions to the same roles.
 *
 *   Request override  customers-sales C or invoices-payments C (Sales Officer, Accountant)
 *   Approve / reject  customers-sales A or invoices-payments A (Management, Owner, Accountant) – not your own (BR-07)
 *   Hold / release    invoices-payments U (Accountant)
 *   Change limit      invoices-payments A (Accountant)
 *   Send reminder     invoices-payments U or customers-sales U
 */
import { useSession, usePermission } from '@/shared/lib/auth/SessionProvider';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { formatLkr } from '@/shared/lib/format';
import type { CreditOverrideRequest, LedgerCustomer, SalesLedger } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { decideOverride, sendReminder, setCreditHold, type Actor } from '../api/credit-control.api';

import { CreditLimitDialog } from './CreditLimitDialog';
import { OverrideRequestDialog } from './OverrideRequestDialog';

export type CreditPopup =
  | { kind: 'override'; customerCode?: string }
  | { kind: 'hold' | 'release' | 'remind'; customer: LedgerCustomer }
  | { kind: 'limit'; customer: LedgerCustomer; exposure: number }
  | { kind: 'approve' | 'reject'; request: CreditOverrideRequest }
  | null;

export function useCreditAccess() {
  const { user } = useSession();
  const salesC = usePermission('customers-sales', 'C');
  const salesU = usePermission('customers-sales', 'U');
  const salesA = usePermission('customers-sales', 'A');
  const financeC = usePermission('invoices-payments', 'C');
  const financeU = usePermission('invoices-payments', 'U');
  const financeA = usePermission('invoices-payments', 'A');
  const actor: Actor = { id: user?.id ?? '', name: user?.fullName ?? '' };
  return {
    actor,
    canRequest: salesC || financeC,
    canDecide: salesA || financeA,
    canHold: financeU,
    canLimit: financeA,
    canRemind: salesU || financeU,
    /** Four-eyes (BR-07): you can't decide a request you made yourself. */
    isOwnRequest: (request: CreditOverrideRequest) => request.requestedBy === actor.name,
  };
}

export function CreditPopups({
  popup,
  ledger,
  onClose,
  onDone,
}: {
  popup: CreditPopup;
  ledger: SalesLedger;
  onClose: () => void;
  /** Called with the confirmation message after a successful change. */
  onDone: (message: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const { actor, canDecide } = useCreditAccess();
  if (!popup) return null;
  const nameOf = (code: string) => ledger.customers.find((c) => c.code === code)?.name ?? code;

  switch (popup.kind) {
    case 'override':
      return (
        <OverrideRequestDialog
          ledger={ledger}
          actor={actor}
          customerCode={popup.customerCode}
          onClose={onClose}
          onSaved={(r) => onDone(t('creditControl.override.sentMsg', { ref: r.orderRef }))}
        />
      );
    case 'limit':
      return (
        <CreditLimitDialog
          customer={popup.customer}
          exposure={popup.exposure}
          actor={actor}
          onClose={onClose}
          onSaved={(limit) =>
            onDone(t('creditControl.limit.savedMsg', { name: popup.customer.name, limit: formatLkr(limit, locale) }))
          }
        />
      );
    case 'hold':
    case 'release':
      return (
        <ConfirmDialog
          open
          onClose={onClose}
          title={t(`creditControl.${popup.kind}.title`, { name: popup.customer.name })}
          description={t(`creditControl.${popup.kind}.text`)}
          confirmLabel={t(`creditControl.${popup.kind}.action`)}
          tone={popup.kind === 'hold' ? 'danger' : 'primary'}
          reason={{ label: t('common.reason'), required: true, hint: t('creditControl.reasonHint') }}
          errorText={t('creditControl.errors.REASON_REQUIRED')}
          onConfirm={async (reason) => {
            await setCreditHold(popup.customer.code, popup.kind === 'hold', reason, actor);
            onDone(t(`creditControl.${popup.kind}.doneMsg`, { name: popup.customer.name }));
          }}
        />
      );
    case 'remind':
      return (
        <ConfirmDialog
          open
          onClose={onClose}
          title={t('creditControl.remind.title', { name: popup.customer.name })}
          description={t('creditControl.remind.text', { email: popup.customer.contactEmail })}
          confirmLabel={t('creditControl.remind.action')}
          reason={{ label: t('creditControl.remind.note') }}
          onConfirm={async (note) => {
            await sendReminder(popup.customer.code, note, actor);
            onDone(t('creditControl.remind.doneMsg', { email: popup.customer.contactEmail }));
          }}
        />
      );
    case 'approve':
    case 'reject':
      return (
        <ConfirmDialog
          open
          onClose={onClose}
          title={t(`creditControl.decide.${popup.kind}Title`, { ref: popup.request.orderRef })}
          description={t('creditControl.decide.text', {
            name: nameOf(popup.request.customerCode),
            amount: formatLkr(popup.request.amount, locale),
            by: popup.request.requestedBy,
          })}
          confirmLabel={t(popup.kind === 'approve' ? 'common.approve' : 'common.reject')}
          tone={popup.kind === 'approve' ? 'primary' : 'danger'}
          reason={{
            label: t(popup.kind === 'approve' ? 'creditControl.decide.note' : 'common.reason'),
            required: popup.kind === 'reject',
            hint: popup.kind === 'reject' ? t('creditControl.reasonHint') : undefined,
          }}
          errorText={t('creditControl.decide.error')}
          onConfirm={async (note) => {
            const r = await decideOverride(popup.request.id, popup.kind === 'approve' ? 'APPROVED' : 'REJECTED', note, {
              ...actor,
              canApprove: canDecide,
            });
            onDone(
              t(r.status === 'APPROVED' ? 'creditControl.decide.approvedMsg' : 'creditControl.decide.rejectedMsg', {
                ref: r.orderRef,
              }),
            );
          }}
        />
      );
  }
}
