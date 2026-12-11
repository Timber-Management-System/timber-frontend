'use client';

import { useEffect, useState } from 'react';

import { useSession } from '@/shared/lib/auth/SessionProvider';

import { getMovements, getStockLines, readMovements, readStockLines, saveLedger } from '../api/movementsApi';
import { useMovementCopy } from '../copy';
import {
  applyMovement,
  needsApproval,
  nextMovementId,
  stockViolation,
  validateMovement,
  type MovementErrors,
} from '../schemas/movement';
import type { MovementInput, StockLine, StockMovement, Violation } from '../types';
import { fmt } from '../utils';

export type RecordResult = { ok: true } | { ok: false; errors?: MovementErrors; blocked?: Violation };
type Notice = { message: string; tone: 'ok' | 'warn' | 'critical' };

/**
 * Movement ledger for FR-31.
 * BR-05 blocks anything that would make stock negative (the attempt is logged), BR-07 sends adjust and scrap for approval,
 * BR-09: entries are never edited or deleted, only given a new status.
 * Backend integration: replace the three actions with API calls; the backend enforces the same rules.
 */
export function useStockMovements() {
  const copy = useMovementCopy();
  const { user } = useSession();
  const USER = user?.fullName ?? '';
  const [items, setItemsState] = useState<StockLine[]>(getStockLines);
  const [movements, setMovementsState] = useState<StockMovement[]>(getMovements);
  const [notice, setNotice] = useState<Notice | null>(null);

  // The ledger is shared (FR-41 posts returns to it): read the stored copy once in the browser.
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setItemsState(readStockLines());
      setMovementsState(readMovements());
    });
    return () => {
      active = false;
    };
  }, []);

  // Every change is saved, so it is still there after a reload and other pages see it.
  const setItems = (next: StockLine[]) => {
    setItemsState(next);
    saveLedger(next, readMovements());
  };
  const setMovements = (next: StockMovement[]) => {
    setMovementsState(next);
    saveLedger(readStockLines(), next);
  };

  const notify = (message: string, tone: Notice['tone'] = 'ok') => {
    setNotice({ message, tone });
    window.setTimeout(() => setNotice(null), 4500);
  };

  const record = (input: MovementInput): RecordResult => {
    const item = items.find((i) => i.id === input.itemId);
    const errors = validateMovement(input, item);
    if (Object.keys(errors).length || !item) return { ok: false, errors };

    // Typed destination: trim it and reuse the spelling already in stock ("yard b" -> "Yard B").
    const typedTo = input.toLocation?.trim() ?? '';
    const destination = items.find((i) => i.location.toLowerCase() === typedTo.toLowerCase())?.location ?? typedTo;

    const base: Omit<StockMovement, 'status'> = {
      id: nextMovementId(movements),
      type: input.type,
      itemId: item.id,
      itemCode: item.code,
      fromLocation: input.type === 'receive' ? null : item.location,
      toLocation: input.type === 'transfer' ? destination : input.type === 'receive' ? item.location : null,
      qtyM3: input.qtyM3,
      direction: input.type === 'adjust' ? (input.direction ?? 'increase') : undefined,
      user: USER,
      at: new Date().toISOString(),
      reason: input.reason.trim(),
      reference: input.reference.trim(),
    };

    const violation = stockViolation(input, item); // BR-05
    if (violation) {
      setMovements([{ ...base, status: 'blocked', violation }, ...movements]);
      notify(copy.toast.blocked, 'critical');
      return { ok: false, blocked: violation };
    }
    if (needsApproval(input.type)) {
      // BR-07
      setMovements([{ ...base, status: 'pending' }, ...movements]);
      notify(copy.toast.sent(base.id), 'warn');
      return { ok: true };
    }
    const posted: StockMovement = { ...base, status: 'posted' };
    setItems(applyMovement(items, posted));
    setMovements([posted, ...movements]);
    notify(copy.toast.posted(base.id, fmt(input.qtyM3), copy.movementType[input.type].toLowerCase()));
    return { ok: true };
  };

  const decide = (id: string, approve: boolean) => {
    const m = movements.find((x) => x.id === id);
    if (!m || m.status !== 'pending') return;
    const patch = (p: Partial<StockMovement>) => setMovements(movements.map((x) => (x.id === id ? { ...x, ...p } : x)));
    if (!approve) {
      patch({ status: 'rejected', rejected: true });
      notify(copy.toast.rejected(id), 'warn');
      return;
    }
    const item = items.find((i) => i.id === m.itemId);
    const violation: Violation | null = item ? stockViolation(m, item) : { kind: 'onHand', onHandM3: 0 };
    if (violation) {
      patch({ status: 'blocked', violation });
      notify(copy.toast.notApproved(id), 'critical');
      return;
    }
    setItems(applyMovement(items, m));
    patch({ status: 'posted' });
    notify(copy.toast.approved(id));
  };

  return { items, movements, notice, record, decide };
}
