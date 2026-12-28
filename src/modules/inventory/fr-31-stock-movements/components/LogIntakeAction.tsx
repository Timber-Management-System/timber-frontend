'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ApiError } from '@/shared/lib/api-client';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useTranslateOr } from '@/web-requirements/wr-08-multi-language';

import { addReceiptToStock, fetchLogIntake, type LogIntake } from '../api/logIntakeApi';

/** Shown on a confirmed log receipt (FR-24): puts the received logs into yard stock for the sawmill. */
export function LogIntakeAction({ receiptId }: { receiptId: number }) {
  const tOr = useTranslateOr();
  const tr = (key: string, fallback: string) => tOr(`stockMovements.intake.${key}`, fallback);
  const canAdd = usePermission('inventory', 'C');
  const [intake, setIntake] = useState<LogIntake>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const explain = (cause: unknown) =>
    (cause instanceof ApiError && cause.serverMessage) || tr('failed', 'Yard stock could not be checked. Please try again.');

  useEffect(() => {
    let current = true;
    fetchLogIntake(receiptId)
      .then((value) => current && setIntake(value))
      .catch((cause) => current && setError((cause instanceof ApiError && cause.serverMessage) || ''));
    return () => {
      current = false;
    };
  }, [receiptId]);

  const add = async () => {
    setBusy(true);
    setError(undefined);
    try {
      setIntake(await addReceiptToStock(receiptId));
    } catch (cause) {
      setError(explain(cause));
    } finally {
      setBusy(false);
    }
  };

  const done = intake !== undefined && intake.inStock >= intake.logs;

  return (
    <>
      <Callout tone={done ? 'ok' : 'info'}>
        {done
          ? tr('done', 'All logs of this receipt are in yard stock.')
          : tr('pending', 'Physical receiving confirmed. The logs are not in yard stock yet.')}
        {intake && ` (${intake.inStock}/${intake.logs})`}
      </Callout>
      {error !== undefined && <Callout tone="crit">{error || explain(undefined)}</Callout>}
      {!done && canAdd && (
        <div>
          <Button loading={busy} onClick={add}>
            {tr('add', 'Add to yard stock')}
          </Button>
        </div>
      )}
    </>
  );
}
