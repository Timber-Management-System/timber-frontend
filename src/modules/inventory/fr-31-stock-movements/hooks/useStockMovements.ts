'use client';

import { useEffect, useState } from 'react';

import { errorText } from '@/shared/hooks/useRecord';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import {
  approveAdjustment,
  listLedger,
  listStockLines,
  recordLedger,
  rejectAdjustment,
  type LedgerEntryDto,
  type LedgerType,
  type StockLineDto,
} from '@/shared/lib/inventory-stock';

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

export type RecordResult =
  { ok: true } | { ok: false; errors?: MovementErrors; blocked?: Violation; server?: string };
type Notice = { message: string; tone: 'ok' | 'warn' | 'critical' };

const toLine = (line: StockLineDto): StockLine => ({
  id: String(line.id),
  code: line.code,
  species: line.species ?? '-',
  grade: line.grade,
  size: line.size ?? (line.lengthM != null ? `${line.lengthM.toFixed(1)} m` : '-'),
  location: line.location ?? '-',
  onHandM3: line.onHandM3,
  reservedM3: line.reservedM3,
});

const toMovement = (entry: LedgerEntryDto): StockMovement => ({
  id: entry.number,
  type: (entry.type ?? 'ADJUST').toLowerCase() as StockMovement['type'],
  itemId: String(entry.itemId),
  itemCode: entry.itemCode,
  fromLocation: entry.fromLocation,
  toLocation: entry.toLocation,
  qtyM3: entry.quantityM3,
  direction: entry.type === 'ADJUST' ? (entry.direction === -1 ? 'decrease' : 'increase') : undefined,
  user: entry.user,
  at: entry.at,
  reason: entry.reason ?? '',
  reference: entry.reference ?? '',
  status: entry.status.toLowerCase() as StockMovement['status'],
  rejected: entry.status === 'REJECTED',
  adjustmentId: entry.adjustmentId ?? undefined,
  version: entry.version ?? undefined,
});

/**
 * Movement ledger for FR-31.
 * BR-05 blocks anything that would make stock negative (the attempt is logged), BR-07 sends adjust and scrap for approval,
 * BR-09: entries are never edited or deleted, only given a new status.
 * With the real backend the server applies the same rules; the arrays here only mirror it.
 */
export function useStockMovements() {
  const copy = useMovementCopy();
  const { user } = useSession();
  const USER = user?.fullName ?? '';
  const [items, setItemsState] = useState<StockLine[]>(USE_MOCK_API ? getStockLines : []);
  const [movements, setMovementsState] = useState<StockMovement[]>(USE_MOCK_API ? getMovements : []);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = () =>
    Promise.all([listStockLines(), listLedger()]).then(
      ([lines, entries]) => {
        setItemsState(lines.map(toLine));
        setMovementsState(entries.map(toMovement));
        setLoadError(null);
      },
      (error: unknown) => setLoadError(errorText(error)),
    );

  // The ledger is shared (FR-41 posts returns to it): read the stored copy once in the browser.
  useEffect(() => {
    if (!USE_MOCK_API) {
      void reload();
      return;
    }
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

  const record = async (input: MovementInput): Promise<RecordResult> => {
    const item = items.find((i) => i.id === input.itemId);
    const errors = validateMovement(input, item);
    if (Object.keys(errors).length || !item) return { ok: false, errors };
    if (!USE_MOCK_API) {
      try {
        const saved = await recordLedger({
          itemId: Number(item.id),
          type: input.type.toUpperCase() as LedgerType,
          quantityM3: input.qtyM3,
          direction: input.type === 'adjust' ? (input.direction ?? 'increase') : undefined,
          toLocation: input.type === 'transfer' ? input.toLocation?.trim() : undefined,
          reason: input.reason.trim(),
          reference: input.reference.trim(),
        });
        await reload();
        if (saved.status === 'BLOCKED') {
          notify(copy.toast.blocked, 'critical');
          return { ok: false, blocked: stockViolation(input, item) ?? { kind: 'onHand', onHandM3: item.onHandM3 } };
        }
        if (saved.status === 'PENDING') notify(copy.toast.sent(saved.number), 'warn');
        else
          notify(copy.toast.posted(saved.number, fmt(input.qtyM3), copy.movementType[input.type].toLowerCase()));
        return { ok: true };
      } catch (error) {
        return { ok: false, server: errorText(error) };
      }
    }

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

  const decide = async (id: string, approve: boolean) => {
    const m = movements.find((x) => x.id === id);
    if (!m || m.status !== 'pending') return;
    if (!USE_MOCK_API) {
      try {
        if (approve) await approveAdjustment(m.adjustmentId!, m.version!);
        else await rejectAdjustment(m.adjustmentId!, m.version!, 'Rejected on the stock movements page');
        await reload();
        notify(approve ? copy.toast.approved(id) : copy.toast.rejected(id), approve ? 'ok' : 'warn');
      } catch (error) {
        notify(errorText(error), 'critical');
      }
      return;
    }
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

  return { items, movements, notice, loadError, record, decide };
}
