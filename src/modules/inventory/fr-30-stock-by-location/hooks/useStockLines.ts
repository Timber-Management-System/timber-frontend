'use client';

import { useState } from 'react';

import { getStockLines } from '../api/stockApi';
import { useStockCopy } from '../copy';
import { nextItemCode, validateNewStock, type AddStockErrors } from '../schemas/addStock';
import { validateRelease, type ReleaseErrorKey } from '../schemas/release';
import { validateReserve, type ReserveErrorKey } from '../schemas/reserve';
import type { NewStockInput, StockItem } from '../types';
import { fmt, round } from '../utils';

export type SaveResult = { ok: true } | { ok: false; errors: AddStockErrors };
export type ReserveResult = { ok: true } | { ok: false; error: ReserveErrorKey };
export type ReleaseResult = { ok: true } | { ok: false; error: ReleaseErrorKey };

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Stock lines for FR-30: add stock, edit (move a log forward a stage) and reserve. Backend integration: call the API in each action. */
export function useStockLines() {
  const copy = useStockCopy();
  const [items, setItems] = useState<StockItem[]>(getStockLines);
  const [notice, setNotice] = useState<string | null>(null);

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

  const addStock = (input: NewStockInput): SaveResult => {
    const errors = validateNewStock(input, items);
    if (Object.keys(errors).length) return { ok: false, errors };
    const code = input.code.trim().toUpperCase() || nextItemCode(items, input.type);
    const item = build(input, { id: `i${Date.now()}`, code });
    setItems([...items, item]);
    notify(copy.addStock.added(code, fmt(item.onHandM3), item.location));
    return { ok: true };
  };

  /** Edit a raw log or work-in-progress line. Changing the stage keeps the same code, so the line stays traceable (BR-03). */
  const editStock = (id: string, input: NewStockInput): SaveResult => {
    const current = items.find((i) => i.id === id);
    if (!current) return { ok: true };
    const errors = validateNewStock({ ...input, code: '' }, items);
    if (Object.keys(errors).length) return { ok: false, errors };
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
  const reserveStock = (id: string, qtyM3: number, reference: string): ReserveResult => {
    const item = items.find((i) => i.id === id);
    if (!item) return { ok: true };
    const error = validateReserve(qtyM3, item);
    if (error) return { ok: false, error };
    const reservations = [...item.reservations, { reference: reference.trim().toUpperCase(), qtyM3 }];
    setItems(items.map((i) => (i.id === id ? { ...i, reservations, reservedM3: round(i.reservedM3 + qtyM3) } : i)));
    notify(copy.reserve.done(item.code, fmt(qtyM3)));
    return { ok: true };
  };

  /** Release some or all of one reservation, so that timber can be sold again. */
  const releaseStock = (id: string, index: number, qtyM3: number): ReleaseResult => {
    const item = items.find((i) => i.id === id);
    if (!item) return { ok: true };
    const error = validateRelease(qtyM3, item.reservations[index]);
    if (error) return { ok: false, error };
    const reservations = item.reservations
      .map((r, i) => (i === index ? { ...r, qtyM3: round(r.qtyM3 - qtyM3) } : r))
      .filter((r) => r.qtyM3 > 0);
    const reservedM3 = round(reservations.reduce((sum, r) => sum + r.qtyM3, 0));
    setItems(items.map((i) => (i.id === id ? { ...i, reservations, reservedM3 } : i)));
    notify(copy.release.done(item.code, fmt(qtyM3)));
    return { ok: true };
  };

  return { items, notice, addStock, editStock, reserveStock, releaseStock };
}
