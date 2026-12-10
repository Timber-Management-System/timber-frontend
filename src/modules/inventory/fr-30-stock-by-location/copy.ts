'use client';

import { useMemo } from 'react';

import { useT, type Translator } from '@/web-requirements/wr-08-multi-language';

import type { AddStockErrorKey } from './schemas/addStock';
import type { ReleaseErrorKey } from './schemas/release';
import type { ReserveErrorKey } from './schemas/reserve';
import type { ItemType } from './types';
import type { StockStatusKey } from './utils';

/**
 * All text on the FR-30 screen, read from `stockLocation.*` in src/i18n/messages (English, Sinhala, Tamil).
 * Error texts keep their {placeholders}; the form fills them in.
 */
export function buildStockCopy(t: Translator) {
  const k = (key: string, params?: Record<string, string | number>) => t(`stockLocation.${key}`, params);
  return {
    kicker: k('kicker'),
    close: t('common.close'),
    cancel: t('common.cancel'),
    optional: k('optional'),
    itemType: {
      raw_log: k('itemType.raw_log'),
      wip: k('itemType.wip'),
      finished: k('itemType.finished'),
    } satisfies Record<ItemType, string>,
    stockStatus: {
      inProcess: k('status.inProcess'),
      outOfStock: k('status.outOfStock'),
      reserved: k('status.reserved'),
      lowStock: k('status.lowStock'),
      partReserved: k('status.partReserved'),
      available: k('status.available'),
    } satisfies Record<StockStatusKey, string>,

    page: {
      title: k('title'),
      subtitle: k('subtitle'),
      addStock: k('addStock'),
      typeLabel: k('typeLabel'),
      tabs: {
        all: k('tabs.all'),
        raw_log: k('tabs.raw_log'),
        wip: k('tabs.wip'),
        finished: k('tabs.finished'),
      },
      stats: {
        logs: k('kpi.logs'),
        logsUnit: k('kpi.logsUnit'),
        logsFoot: k('kpi.logsHint'),
        finished: k('kpi.finished'),
        finishedFoot: k('kpi.finishedHint'),
        reserved: k('kpi.reserved'),
        reservedFoot: k('kpi.reservedHint'),
        low: k('kpi.low'),
        lowFoot: k('kpi.lowHint'),
        items: k('kpi.itemsUnit'),
      },
      searchPlaceholder: k('searchPlaceholder'),
      allSpecies: k('allSpecies'),
      allGrades: k('allGrades'),
      allLocations: k('allLocations'),
      allStatuses: k('allStatuses'),
      held: k('status.held'),
      species: k('species'),
      grade: k('grade'),
      location: k('location'),
      cols: {
        code: k('cols.code'),
        type: k('cols.type'),
        species: k('species'),
        grade: k('grade'),
        size: k('cols.size'),
        location: k('cols.location'),
        onHand: k('cols.onHand'),
        reserved: k('cols.reserved'),
        available: k('cols.available'),
        status: k('cols.status'),
        actions: t('common.actions'),
      },
      view: k('view'),
      edit: k('edit'),
      reserve: k('reserve'),
      release: k('release'),
      noneAvailable: k('noneAvailable'),
      empty: k('empty'),
      emptyHint: k('emptyHint'),
      csvName: 'stock-by-location',
    },

    detail: {
      sectionStock: k('detail.sectionStock'),
      onHand: k('detail.onHand'),
      reserved: k('detail.reserved'),
      available: k('detail.available'),
      reservations: k('detail.reservations'),
      noReservations: k('detail.noReservations'),
      noReference: k('detail.noReference'),
    },

    form: {
      sectionDetails: k('form.sectionDetails'),
      sectionQuantity: k('form.sectionQuantity'),
      stockType: k('typeLabel'),
      stage: k('form.stage'),
      code: k('cols.code'),
      codeHint: k('form.codeHint'),
      codeLocked: k('form.codeLocked'),
      species: k('species'),
      speciesPlaceholder: k('form.speciesPlaceholder'),
      selectGrade: k('form.selectGrade'),
      grade: k('grade'),
      size: k('form.size'),
      sizePlaceholder: '50×150×3000',
      length: k('form.length'),
      qty: k('form.qty'),
      location: k('location'),
      locationPlaceholder: k('form.locationPlaceholder'),
      low: k('form.low'),
    },

    addStock: {
      title: k('addStock'),
      description: k('addForm.description'),
      submit: k('addForm.submit'),
      added: (code: string, qty: string, location: string) => k('addForm.added', { code, qty, location }),
    },

    editStock: {
      title: (type: string, code: string) => k('editForm.title', { type: type.toLowerCase(), code }),
      description: k('editForm.description'),
      stageHint: k('editForm.stageHint'),
      submit: t('common.saveChanges'),
      saved: (code: string) => k('editForm.saved', { code }),
      moved: (code: string, stage: string) => k('editForm.moved', { code, stage }),
    },

    reserve: {
      title: (code: string) => k('reserveForm.title', { code }),
      description: k('reserveForm.description'),
      available: (qty: string) => k('reserveForm.available', { qty }),
      qty: k('reserveForm.qty'),
      reference: k('reserveForm.reference'),
      referencePlaceholder: 'SO-118',
      submit: k('reserve'),
      done: (code: string, qty: string) => k('reserveForm.done', { code, qty }),
    },

    release: {
      title: (code: string) => k('releaseForm.title', { code }),
      description: k('releaseForm.description'),
      reservation: k('releaseForm.reservation'),
      qty: k('releaseForm.qty'),
      submit: k('release'),
      option: (reference: string, qty: string) => `${reference} · ${qty} m³`,
      done: (code: string, qty: string) => k('releaseForm.done', { code, qty }),
    },

    errors: {
      codeExists: k('errors.codeExists'),
      chooseSpecies: k('errors.chooseSpecies'),
      chooseLocation: k('errors.chooseLocation'),
      qtyPositive: k('errors.qtyPositive'),
      lengthPositive: k('errors.lengthPositive'),
      chooseGrade: k('errors.chooseGrade'),
      sizeRequired: k('errors.sizeRequired'),
      notNegative: k('errors.notNegative'),
      exceedsAvailable: k('errors.exceedsAvailable'),
      chooseReservation: k('errors.chooseReservation'),
      exceedsReserved: k('errors.exceedsReserved'),
    } satisfies Record<AddStockErrorKey | ReserveErrorKey | ReleaseErrorKey, string>,
  };
}

export type StockCopy = ReturnType<typeof buildStockCopy>;

/** `const copy = useStockCopy();` in any FR-30 component or hook. */
export function useStockCopy(): StockCopy {
  const t = useT();
  return useMemo(() => buildStockCopy(t), [t]);
}
