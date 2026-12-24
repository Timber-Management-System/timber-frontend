'use client';

import { useEffect, useState } from 'react';

import { errorText } from '@/shared/hooks/useRecord';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import {
  createStockLine,
  listStockLines,
  releaseHold,
  reserveStockLine,
  stageOf,
  updateStockLine,
  type StockLineBody,
  type StockLineDto,
} from '@/shared/lib/inventory-stock';

import { getStockLines } from '../api/stockApi';
import { useStockCopy } from '../copy';
import { nextItemCode, validateNewStock, type AddStockErrors } from '../schemas/addStock';
import { validateRelease, type ReleaseErrorKey } from '../schemas/release';
import { validateReserve, type ReserveErrorKey } from '../schemas/reserve';
import type { NewStockInput, StockItem } from '../types';
import { fmt, round } from '../utils';

export type SaveResult = { ok: true } | { ok: false; errors: AddStockErrors; server?: string };
export type ReserveResult = { ok: true } | { ok: false; error?: ReserveErrorKey; server?: string };
export type ReleaseResult = { ok: true } | { ok: false; error?: ReleaseErrorKey; server?: string };

const TYPE_OF = { LOG: 'raw_log', WIP: 'wip', SAWN: 'finished' } as const;

function toItem(line: StockLineDto): StockItem {
  const type = TYPE_OF[stageOf(line.itemType)];
  return {
    id: String(line.id),
    code: line.code,
    type,
    species: line.species ?? '-',
    grade: line.grade,
    size: type === 'raw_log' && line.lengthM != null ? `${line.lengthM.toFixed(1)} m` : (line.size ?? '-'),
    location: line.location ?? '-',
    onHandM3: line.onHandM3,
    reservedM3: line.reservedM3,
    reservations: line.reservations.map((r) => ({ id: r.id, reference: r.reference, qtyM3: r.quantityM3 })),
    lowStockM3: line.minThresholdM3 ?? 0,
  };
}

function toBody(input: NewStockInput): StockLineBody {
  return {
    itemType: input.type === 'raw_log' ? 'LOG' : input.type === 'wip' ? 'WIP' : 'SAWN',
    code: input.code.trim() || undefined,
    species: input.species.trim(),
    grade: input.type === 'finished' ? input.grade : undefined,
    size: input.type === 'finished' ? input.size.trim() : undefined,
    lengthM: input.type === 'raw_log' ? input.lengthM : undefined,
    location: input.location.trim(),
    quantityM3: round(input.qtyM3),
    minThresholdM3: input.type === 'finished' ? input.lowStockM3 : undefined,
  };
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Stock lines for FR-30: add stock, edit (move a log forward a stage) and reserve. */
export function useStockLines() {
  const copy = useStockCopy();
  const [items, setItems] = useState<StockItem[]>(USE_MOCK_API ? getStockLines : []);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = () =>
    listStockLines().then(
      (lines) => {
        setItems(lines.map(toItem));
        setLoadError(null);
      },
      (error: unknown) => setLoadError(errorText(error)),
    );

  useEffect(() => {
    if (!USE_MOCK_API) void reload();
  }, []);

  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4500);
  };

  /** Build a stock line from form values. Typed text is trimmed and reuses the spelling already in stock ("teak" -> "Teak"). */
  const build = (input: NewStockInput, base: Pick<StockItem, 'id' | 'code'> & Partial<StockItem>): StockItem => {
    const species = items.find((i) => same(i.species, input.species.trim()))?.species ?? input.species.trim();
    const location = items.find((i) => same(i.location, input.location.trim()))?.location ?? input.location.trim();
    return {
      reservedM3: 0,
      reservations: [],
      ...base,
      type: input.type,
      species,
      location,
      grade: input.type === 'finished' ? input.grade : null,
      size:
        input.type === 'raw_log'
          ? `${input.lengthM.toFixed(1)} m`
          : input.type === 'finished'
            ? input.size.trim()
            : '-',
      onHandM3: round(input.qtyM3),
      lowStockM3: input.type === 'finished' ? input.lowStockM3 : 0,
    };
  };

  const addStock = async (input: NewStockInput): Promise<SaveResult> => {
    const errors = validateNewStock(input, items);
    if (Object.keys(errors).length) return { ok: false, errors };
    if (!USE_MOCK_API) {
      try {
        const saved = await createStockLine(toBody(input));
        await reload();
        notify(copy.addStock.added(saved.code, fmt(saved.onHandM3), saved.location ?? ''));
        return { ok: true };
      } catch (error) {
        return { ok: false, errors: {}, server: errorText(error) };
      }
    }
    const code = input.code.trim().toUpperCase() || nextItemCode(items, input.type);
    const item = build(input, { id: `i${Date.now()}`, code });
    setItems([...items, item]);
    notify(copy.addStock.added(code, fmt(item.onHandM3), item.location));
    return { ok: true };
  };

  /** Edit a raw log or work-in-progress line. Changing the stage keeps the same code, so the line stays traceable (BR-03). */
  const editStock = async (id: string, input: NewStockInput): Promise<SaveResult> => {
    const current = items.find((i) => i.id === id);
    if (!current) return { ok: true };
    const errors = validateNewStock({ ...input, code: '' }, items);
    if (Object.keys(errors).length) return { ok: false, errors };
    if (!USE_MOCK_API) {
      try {
        await updateStockLine(id, toBody({ ...input, code: '' }));
        await reload();
        notify(
          input.type === current.type
            ? copy.editStock.saved(current.code)
            : copy.editStock.moved(current.code, copy.itemType[input.type].toLowerCase()),
        );
        return { ok: true };
      } catch (error) {
        return { ok: false, errors: {}, server: errorText(error) };
      }
    }
    const updated = build(input, { id: current.id, code: current.code });
    setItems(items.map((i) => (i.id === id ? updated : i)));
    notify(
      updated.type === current.type
        ? copy.editStock.saved(updated.code)
        : copy.editStock.moved(updated.code, copy.itemType[updated.type].toLowerCase()),
    );
    return { ok: true };
  };

  /** Reserve finished timber for a sales order. */
  const reserveStock = async (id: string, qtyM3: number, reference: string): Promise<ReserveResult> => {
    const item = items.find((i) => i.id === id);
    if (!item) return { ok: true };
    const error = validateReserve(qtyM3, item);
    if (error) return { ok: false, error };
    if (!USE_MOCK_API) {
      try {
        await reserveStockLine(Number(id), round(qtyM3), reference.trim().toUpperCase());
        await reload();
        notify(copy.reserve.done(item.code, fmt(qtyM3)));
        return { ok: true };
      } catch (failure) {
        return { ok: false, server: errorText(failure) };
      }
    }
    const reservations = [...item.reservations, { reference: reference.trim().toUpperCase(), qtyM3 }];
    setItems(items.map((i) => (i.id === id ? { ...i, reservations, reservedM3: round(i.reservedM3 + qtyM3) } : i)));
    notify(copy.reserve.done(item.code, fmt(qtyM3)));
    return { ok: true };
  };

  /** Release some or all of one reservation, so that timber can be sold again. */
  const releaseStock = async (id: string, index: number, qtyM3: number): Promise<ReleaseResult> => {
    const item = items.find((i) => i.id === id);
    if (!item) return { ok: true };
    const error = validateRelease(qtyM3, item.reservations[index]);
    if (error) return { ok: false, error };
    if (!USE_MOCK_API) {
      try {
        await releaseHold(item.reservations[index]!.id!, round(qtyM3));
        await reload();
        notify(copy.release.done(item.code, fmt(qtyM3)));
        return { ok: true };
      } catch (failure) {
        return { ok: false, server: errorText(failure) };
      }
    }
    const reservations = item.reservations
      .map((r, i) => (i === index ? { ...r, qtyM3: round(r.qtyM3 - qtyM3) } : r))
      .filter((r) => r.qtyM3 > 0);
    const reservedM3 = round(reservations.reduce((sum, r) => sum + r.qtyM3, 0));
    setItems(items.map((i) => (i.id === id ? { ...i, reservations, reservedM3 } : i)));
    notify(copy.release.done(item.code, fmt(qtyM3)));
    return { ok: true };
  };

  return { items, notice, loadError, addStock, editStock, reserveStock, releaseStock };
}
