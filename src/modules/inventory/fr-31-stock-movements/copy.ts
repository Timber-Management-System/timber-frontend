'use client';

import { useMemo } from 'react';

import { useT, type Translator } from '@/web-requirements/wr-08-multi-language';

import type { MovementErrorKey } from './schemas/movement';
import type { MovementStatus, MovementType, Violation } from './types';
import { fmt } from './utils';

/** All text on the FR-31 screen, read from `stockMovements.*` in src/i18n/messages (English, Sinhala, Tamil). */
export function buildMovementCopy(t: Translator) {
  const k = (key: string, params?: Record<string, string | number>) => t(`stockMovements.${key}`, params);
  return {
    kicker: k('kicker'),
    close: t('common.close'),
    cancel: t('common.cancel'),
    optional: k('form.optional'),
    movementType: {
      receive: k('type.receive'),
      transfer: k('type.transfer'),
      issue: k('type.issue'),
      adjust: k('type.adjust'),
      scrap: k('type.scrap'),
    } satisfies Record<MovementType, string>,
    movementStatus: {
      posted: k('status.posted'),
      pending: k('status.pending'),
      blocked: k('status.blocked'),
      rejected: k('status.rejected'),
    } satisfies Record<MovementStatus, string>,
    /** BR-05 message for a blocked movement. */
    violation: (v: Violation) =>
      v.kind === 'available'
        ? k('violation.available', { available: fmt(v.availableM3 ?? 0), reserved: fmt(v.reservedM3 ?? 0) })
        : k('violation.onHand', { onHand: fmt(v.onHandM3 ?? 0) }),

    page: {
      title: k('title'),
      subtitle: k('subtitle'),
      exportCsv: k('exportCsv'),
      recordMovement: k('recordMovement'),
      typeLabel: k('typeLabel'),
      stats: {
        posted: k('kpi.posted'),
        postedUnit: k('kpi.postedUnit'),
        postedFoot: k('kpi.postedHint'),
        pending: k('kpi.pending'),
        pendingFoot: k('kpi.pendingHint'),
        blocked: k('kpi.blocked'),
        blockedFoot: k('kpi.blockedHint'),
        scrapped: k('kpi.scrapped'),
        scrappedFoot: k('kpi.scrappedHint'),
        entries: k('kpi.entries'),
      },
      allMovements: k('allMovements'),
      allStatuses: k('allStatuses'),
      searchPlaceholder: k('searchPlaceholder'),
      cols: {
        id: k('cols.id'),
        type: k('cols.type'),
        item: k('cols.item'),
        from: k('cols.from'),
        to: k('cols.to'),
        fromTo: k('cols.fromTo'),
        qty: k('cols.qty'),
        reference: k('cols.reference'),
        reason: k('cols.reason'),
        refReason: k('cols.refReason'),
        user: k('cols.user'),
        date: k('cols.date'),
        dateUser: k('cols.dateUser'),
        status: k('cols.status'),
        note: k('cols.note'),
        actions: t('common.actions'),
      },
      empty: k('empty'),
      emptyHint: k('emptyHint'),
      approve: k('approve'),
      reject: k('reject'),
      rejectedNote: k('rejectedNote'),
      csvName: 'stock-movements-audit',
    },

    toast: {
      blocked: k('toast.blocked'),
      sent: (id: string) => k('toast.sent', { id }),
      posted: (id: string, qty: string, type: string) => k('toast.posted', { id, qty, type }),
      rejected: (id: string) => k('toast.rejected', { id }),
      notApproved: (id: string) => k('toast.notApproved', { id }),
      approved: (id: string) => k('toast.approved', { id }),
    },

    form: {
      title: k('form.title'),
      subtitle: k('form.subtitle'),
      sectionMovement: k('form.sectionMovement'),
      sectionDetails: k('form.sectionDetails'),
      type: k('typeLabel'),
      qty: k('form.qty'),
      item: k('form.item'),
      selectItem: k('form.selectItem'),
      adjustment: k('form.adjustment'),
      increase: k('form.increase'),
      decrease: k('form.decrease'),
      moveTo: k('form.moveTo'),
      destinationPlaceholder: k('form.destinationPlaceholder'),
      reference: k('form.reference'),
      referencePlaceholder: 'SO-118, TRP-014…',
      reason: k('form.reason'),
      submitApproval: k('form.submitApproval'),
      submitPost: k('form.submitPost'),
      waitsForApproval: k('form.waitsForApproval'),
      itemOption: (
        code: string,
        species: string,
        grade: string | null,
        size: string,
        location: string,
        available: string,
      ) => k('form.itemOption', { code, item: grade ? `${species} ${grade}` : species, size, location, available }),
      blockedPrefix: k('form.blockedPrefix'),
      blockedSuffix: k('form.blockedSuffix'),
      willBeBlocked: k('form.willBeBlocked'),
    },

    errors: {
      chooseType: k('errors.chooseType'),
      chooseItem: k('errors.chooseItem'),
      qtyPositive: k('errors.qtyPositive'),
      chooseDestination: k('errors.chooseDestination'),
      destinationDiffers: k('errors.destinationDiffers'),
      reasonRequired: k('errors.reasonRequired'),
    } satisfies Record<MovementErrorKey, string>,
  };
}

export type MovementCopy = ReturnType<typeof buildMovementCopy>;

/** `const copy = useMovementCopy();` in any FR-31 component or hook. */
export function useMovementCopy(): MovementCopy {
  const t = useT();
  return useMemo(() => buildMovementCopy(t), [t]);
}
