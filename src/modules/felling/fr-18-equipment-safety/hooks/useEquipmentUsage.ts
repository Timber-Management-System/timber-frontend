'use client';

/** Equipment usage records and their actions. Each action updates the list with the record the API returns. */
import { useMemo } from 'react';

import {
  approveEquipmentUsage,
  createEquipmentUsage,
  listEquipmentUsage,
  returnEquipmentUsage,
  submitEquipmentUsage,
  updateEquipmentUsage,
  voidEquipmentUsage,
} from '../api/equipment-usage.api';
import type { EquipmentUsageInput } from '../types/equipment-usage.types';
import type { Fr18User } from '../types/user.types';

import { useRecordList } from './useRecordList';

export function useEquipmentUsage(user: Fr18User) {
  const { records, workOrders, loading, error, reload, upsert, saveAndRefresh } = useRecordList(listEquipmentUsage);

  const actions = useMemo(
    () => ({
      /** Saves a new record as a Draft, then refreshes the table. */
      create: (input: EquipmentUsageInput) => saveAndRefresh(createEquipmentUsage(input, { submit: false, user })),
      /** Updates a record (its status is kept), then refreshes the table. */
      update: (id: string, input: EquipmentUsageInput) =>
        saveAndRefresh(updateEquipmentUsage(id, input, { submit: false, user })),
      submit: (id: string) => submitEquipmentUsage(id).then(upsert),
      approve: (id: string) => approveEquipmentUsage(id, user).then(upsert),
      returnForCorrection: (id: string, note: string) => returnEquipmentUsage(id, note, user).then(upsert),
      voidRecord: (id: string, reason: string) => voidEquipmentUsage(id, reason, user).then(upsert),
    }),
    [saveAndRefresh, upsert, user],
  );

  return { records, workOrders, loading, error, reload, actions };
}
